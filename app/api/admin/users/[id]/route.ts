import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, isAdminEmail, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { updateSubaccount } from '@/lib/paystack'

export const dynamic = 'force-dynamic'

const userActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('suspend'),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
  z.object({
    action: z.literal('unsuspend'),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
  z.object({
    action: z.literal('confirm_email'),
    reason: z.string().trim().min(3).max(500).optional(),
  }),
  z.object({
    action: z.literal('generate_recovery_link'),
  }),
  z.object({
    action: z.literal('update_payment_settings'),
    platformFeePercent: z.number().min(0).max(50),
    customFeeOverride: z.boolean(),
    isVerified: z.boolean().optional(),
    syncPaystack: z.boolean().optional(),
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

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(id)
  if (userError || !userData?.user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  const targetUser = userData.user

  const [orgSettingsRes, paymentSettingsRes, eventsRes, settlementsRes, termsRes, auditRes] =
    await Promise.all([
      admin.from('organizer_settings').select('*').eq('organizer_id', id).maybeSingle(),
      admin.from('organizer_payment_settings').select('*').eq('organizer_id', id).maybeSingle(),
      admin
        .from('events')
        .select('id, name, status, event_type, date, venue, pricing_version, included_free_seats, purchased_free_seats, created_at')
        .eq('organizer_id', id)
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('settlements')
        .select('id, paystack_settlement_id, transfer_reference, settlement_date, total_amount, status')
        .eq('organizer_id', id)
        .order('settlement_date', { ascending: false })
        .limit(20),
      admin
        .from('terms_acceptances')
        .select('id, document, version, accepted_at')
        .eq('user_id', id)
        .order('accepted_at', { ascending: false })
        .limit(10),
      admin
        .from('admin_audit_logs')
        .select('id, admin_email, action, reason, metadata, created_at')
        .eq('target_id', id)
        .order('created_at', { ascending: false })
        .limit(15),
    ])

  const bannedUntil = targetUser.banned_until ?? null
  const isBanned = Boolean(
    bannedUntil && Number.isFinite(new Date(bannedUntil).getTime()) && new Date(bannedUntil).getTime() > Date.now()
  )

  return NextResponse.json({
    user: {
      id: targetUser.id,
      email: targetUser.email ?? '',
      fullName:
        typeof (targetUser.user_metadata as Record<string, unknown> | undefined)?.full_name === 'string'
          ? String((targetUser.user_metadata as Record<string, unknown>).full_name)
          : null,
      phone: targetUser.phone ?? null,
      isAdmin: isAdminEmail(targetUser.email),
      emailConfirmed: Boolean(targetUser.email_confirmed_at),
      emailConfirmedAt: targetUser.email_confirmed_at ?? null,
      banned: isBanned,
      bannedUntil,
      createdAt: targetUser.created_at,
      lastSignInAt: targetUser.last_sign_in_at ?? null,
    },
    organizerSettings: orgSettingsRes.data ?? null,
    paymentSettings: paymentSettingsRes.data ?? null,
    events: eventsRes.data ?? [],
    settlements: settlementsRes.data ?? [],
    termsAcceptances: termsRes.data ?? [],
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

  const parsed = userActionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request payload' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(id)
  if (targetError || !targetData?.user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  const targetUser = targetData.user
  const payload = parsed.data

  switch (payload.action) {
    case 'suspend': {
      if (id === adminUser.id) {
        return NextResponse.json({ error: 'Cannot suspend your own admin account' }, { status: 400 })
      }
      if (isAdminEmail(targetUser.email)) {
        return NextResponse.json(
          { error: 'Cannot suspend another allowlisted admin account' },
          { status: 400 }
        )
      }

      const { data: updated, error: updateErr } = await admin.auth.admin.updateUserById(id, {
        ban_duration: '876000h',
      })
      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }

      await logAdminAction({
        adminUser,
        action: 'user.suspend',
        targetType: 'user',
        targetId: id,
        targetLabel: targetUser.email ?? id,
        reason: payload.reason,
        metadata: { ban_duration: '876000h' },
        request,
      })

      return NextResponse.json({
        success: true,
        bannedUntil: updated.user?.banned_until ?? null,
      })
    }

    case 'unsuspend': {
      const { error: updateErr } = await admin.auth.admin.updateUserById(id, {
        ban_duration: 'none',
      })
      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }

      await logAdminAction({
        adminUser,
        action: 'user.unsuspend',
        targetType: 'user',
        targetId: id,
        targetLabel: targetUser.email ?? id,
        reason: payload.reason,
        request,
      })

      return NextResponse.json({ success: true })
    }

    case 'confirm_email': {
      const { error: updateErr } = await admin.auth.admin.updateUserById(id, {
        email_confirm: true,
      })
      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }

      await logAdminAction({
        adminUser,
        action: 'user.confirm_email',
        targetType: 'user',
        targetId: id,
        targetLabel: targetUser.email ?? id,
        reason: payload.reason ?? 'Manual email confirmation by admin',
        request,
      })

      return NextResponse.json({ success: true })
    }

    case 'generate_recovery_link': {
      if (!targetUser.email) {
        return NextResponse.json({ error: 'User has no email address' }, { status: 400 })
      }

      const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
        type: 'recovery',
        email: targetUser.email,
      })
      if (linkErr) {
        return NextResponse.json({ error: linkErr.message }, { status: 500 })
      }

      const actionLink = linkData?.properties?.action_link ?? null
      if (!actionLink) {
        return NextResponse.json({ error: 'Recovery link was not returned' }, { status: 500 })
      }

      // Never store the secret actionLink inside audit log metadata
      await logAdminAction({
        adminUser,
        action: 'user.generate_recovery_link',
        targetType: 'user',
        targetId: id,
        targetLabel: targetUser.email,
        reason: 'Admin generated password recovery link',
        metadata: { type: 'recovery' },
        request,
      })

      return NextResponse.json({ success: true, actionLink })
    }

    case 'update_payment_settings': {
      const { data: existing } = await admin
        .from('organizer_payment_settings')
        .select('platform_fee_percent, custom_fee_override, is_verified, paystack_subaccount_code')
        .eq('organizer_id', id)
        .maybeSingle()

      const nextIsVerified =
        typeof payload.isVerified === 'boolean'
          ? payload.isVerified
          : Boolean(existing?.is_verified)

      const { data: upserted, error: upsertErr } = await admin
        .from('organizer_payment_settings')
        .upsert(
          {
            organizer_id: id,
            platform_fee_percent: payload.platformFeePercent,
            custom_fee_override: payload.customFeeOverride,
            is_verified: nextIsVerified,
          },
          { onConflict: 'organizer_id' }
        )
        .select('*')
        .single()

      if (upsertErr) {
        return NextResponse.json({ error: upsertErr.message }, { status: 500 })
      }

      let paystackSynced = false
      let paystackSyncError: string | null = null
      const subaccountCode = existing?.paystack_subaccount_code ?? upserted?.paystack_subaccount_code

      if (payload.syncPaystack && subaccountCode) {
        const { error: psErr } = await updateSubaccount(subaccountCode, {
          percentage_charge: payload.platformFeePercent,
        })
        if (psErr) {
          paystackSyncError = psErr
        } else {
          paystackSynced = true
        }
      }

      await logAdminAction({
        adminUser,
        action: 'organizer.update_payment_settings',
        targetType: 'organizer',
        targetId: id,
        targetLabel: targetUser.email ?? id,
        reason: payload.reason,
        metadata: {
          before: existing ?? null,
          after: {
            platform_fee_percent: payload.platformFeePercent,
            custom_fee_override: payload.customFeeOverride,
            is_verified: nextIsVerified,
          },
          paystackSynced,
          paystackSyncError,
        },
        request,
      })

      return NextResponse.json({
        success: true,
        paymentSettings: upserted,
        paystackSynced,
        paystackSyncError,
      })
    }
  }
}
