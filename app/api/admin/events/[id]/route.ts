import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const eventActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_status'),
    status: z.enum(['draft', 'published', 'live', 'ended']),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
  z.object({
    action: z.literal('adjust_capacity'),
    addPurchasedSeats: z.number().int().min(-10000).max(50000).optional(),
    includedFreeSeats: z.number().int().min(0).max(1000000).nullable().optional(),
    featureEntitlement: z.enum(['core', 'pro_event_pack', 'enterprise']).optional(),
    platformFeePercent: z.number().min(0).max(50).optional(),
    platformFeeCapKobo: z.number().int().min(0).nullable().optional(),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
  z.object({
    action: z.literal('lockdown_scanners'),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
])

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const { id } = await context.params
  const admin = createAdminClient()

  const { data: event, error } = await admin
    .from('events')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!event) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }

  const [organizerRes, seatUsageRes, tiersRes, scannersRes, paymentsRes, capacityRes, auditRes] =
    await Promise.all([
      admin.auth.admin.getUserById(event.organizer_id),
      admin.rpc('get_event_seat_usage', { p_event_id: id }),
      admin
        .from('ticket_tiers')
        .select('id, name, price, capacity, is_public, currency')
        .eq('event_id', id)
        .is('deleted_at', null)
        .order('price', { ascending: true }),
      admin
        .from('scanner_links')
        .select('id, label, is_active, created_at')
        .eq('event_id', id)
        .order('created_at', { ascending: false }),
      admin
        .from('payments')
        .select('id, paystack_reference, payer_email, payer_name, amount_kobo, net_crenelle_revenue_kobo, currency, status, paystack_channel, paid_at, created_at')
        .eq('event_id', id)
        .order('created_at', { ascending: false })
        .limit(20),
      admin
        .from('event_capacity_purchases')
        .select('id, paystack_reference, blocks_purchased, seats_added, amount_kobo, net_crenelle_revenue_kobo, currency, status, paid_at, created_at')
        .eq('event_id', id)
        .order('created_at', { ascending: false })
        .limit(20),
      admin
        .from('admin_audit_logs')
        .select('id, admin_email, action, reason, metadata, created_at')
        .eq('target_id', id)
        .order('created_at', { ascending: false })
        .limit(15),
    ])

  return NextResponse.json({
    event,
    organizer: organizerRes.data?.user
      ? {
          id: organizerRes.data.user.id,
          email: organizerRes.data.user.email ?? '',
        }
      : { id: event.organizer_id, email: event.organizer_id },
    seatUsage: seatUsageRes.data ?? null,
    tiers: tiersRes.data ?? [],
    scannerLinks: scannersRes.data ?? [],
    payments: paymentsRes.data ?? [],
    capacityPurchases: capacityRes.data ?? [],
    auditLogs: !auditRes.error ? auditRes.data ?? [] : [],
  })
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const { id } = await context.params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = eventActionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request payload' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const { data: existing, error: fetchErr } = await admin
    .from('events')
    .select(
      'id, name, status, purchased_free_seats, included_free_seats, feature_entitlement, platform_fee_percent, platform_fee_cap_kobo'
    )
    .eq('id', id)
    .maybeSingle()

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 })
  }
  if (!existing) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }

  const payload = parsed.data

  switch (payload.action) {
    case 'update_status': {
      const { data: updated, error: updateErr } = await admin
        .from('events')
        .update({ status: payload.status })
        .eq('id', id)
        .select('id, status')
        .single()

      if (updateErr) {
        if (updateErr.message.includes('PAID_EVENT_REQUIRES_SUBACCOUNT')) {
          return NextResponse.json(
            {
              error:
                'Cannot publish or go live: this event has paid ticket tiers and the organizer does not have a verified Paystack subaccount.',
            },
            { status: 400 }
          )
        }
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }

      await logAdminAction({
        adminUser,
        action: 'event.update_status',
        targetType: 'event',
        targetId: id,
        targetLabel: existing.name,
        reason: payload.reason,
        metadata: { before: existing.status, after: payload.status },
        request,
      })

      return NextResponse.json({ success: true, event: updated })
    }

    case 'adjust_capacity': {
      const updateFields: Record<string, unknown> = {}

      if (typeof payload.addPurchasedSeats === 'number' && payload.addPurchasedSeats !== 0) {
        const nextSeats = Math.max(
          0,
          Number(existing.purchased_free_seats ?? 0) + payload.addPurchasedSeats
        )
        updateFields.purchased_free_seats = nextSeats
      }

      if (payload.includedFreeSeats !== undefined) {
        updateFields.included_free_seats = payload.includedFreeSeats
      }

      if (payload.featureEntitlement !== undefined) {
        updateFields.feature_entitlement = payload.featureEntitlement
      }

      if (payload.platformFeePercent !== undefined) {
        updateFields.platform_fee_percent = payload.platformFeePercent
      }

      if (payload.platformFeeCapKobo !== undefined) {
        updateFields.platform_fee_cap_kobo = payload.platformFeeCapKobo
      }

      if (Object.keys(updateFields).length === 0) {
        return NextResponse.json({ error: 'No capacity or pricing fields changed' }, { status: 400 })
      }

      const { data: updated, error: updateErr } = await admin
        .from('events')
        .update(updateFields)
        .eq('id', id)
        .select(
          'id, purchased_free_seats, included_free_seats, feature_entitlement, platform_fee_percent, platform_fee_cap_kobo'
        )
        .single()

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }

      await logAdminAction({
        adminUser,
        action: 'event.adjust_capacity',
        targetType: 'event',
        targetId: id,
        targetLabel: existing.name,
        reason: payload.reason,
        metadata: {
          before: {
            purchased_free_seats: existing.purchased_free_seats,
            included_free_seats: existing.included_free_seats,
            feature_entitlement: existing.feature_entitlement,
            platform_fee_percent: existing.platform_fee_percent,
            platform_fee_cap_kobo: existing.platform_fee_cap_kobo,
          },
          after: updated,
        },
        request,
      })

      return NextResponse.json({ success: true, event: updated })
    }

    case 'lockdown_scanners': {
      const { data: deactivated, error: lockErr } = await admin
        .from('scanner_links')
        .update({ is_active: false })
        .eq('event_id', id)
        .eq('is_active', true)
        .select('id')

      if (lockErr) {
        return NextResponse.json({ error: lockErr.message }, { status: 500 })
      }

      const deactivatedCount = deactivated?.length ?? 0

      await logAdminAction({
        adminUser,
        action: 'event.lockdown_scanners',
        targetType: 'event',
        targetId: id,
        targetLabel: existing.name,
        reason: payload.reason,
        metadata: { deactivatedCount },
        request,
      })

      return NextResponse.json({ success: true, deactivatedCount })
    }
  }
}
