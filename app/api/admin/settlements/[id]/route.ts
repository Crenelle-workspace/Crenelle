import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const settlementUpdateSchema = z.object({
  status: z.enum(['MATCHED', 'DISCREPANCY', 'PENDING']),
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
})

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const { id } = await context.params
  const admin = createAdminClient()

  const { data: settlement, error } = await admin
    .from('settlements')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!settlement) {
    return NextResponse.json({ error: 'Settlement not found' }, { status: 404 })
  }

  const [{ data: orgData }, { data: txns }] = await Promise.all([
    admin.auth.admin.getUserById(settlement.organizer_id),
    admin
      .from('settlement_transactions')
      .select(
        'settlement_id, payment_id, amount_settled, payments(id, paystack_reference, amount_kobo, organiser_amount_kobo, payer_email, paid_at, status, currency, events(id, name))'
      )
      .eq('settlement_id', id),
  ])

  return NextResponse.json({
    settlement: {
      ...settlement,
      organizerEmail: orgData?.user?.email ?? settlement.organizer_id,
    },
    transactions: txns ?? [],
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

  const parsed = settlementUpdateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request payload' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const { data: existing } = await admin
    .from('settlements')
    .select('id, paystack_settlement_id, status')
    .eq('id', id)
    .maybeSingle()

  if (!existing) {
    return NextResponse.json({ error: 'Settlement not found' }, { status: 404 })
  }

  const { data: updated, error: updateErr } = await admin
    .from('settlements')
    .update({ status: parsed.data.status })
    .eq('id', id)
    .select('*')
    .single()

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 })
  }

  await logAdminAction({
    adminUser,
    action: 'settlement.resolve_discrepancy',
    targetType: 'settlement',
    targetId: id,
    targetLabel: existing.paystack_settlement_id,
    reason: parsed.data.reason,
    metadata: { before: existing.status, after: parsed.data.status },
    request,
  })

  return NextResponse.json({ success: true, settlement: updated })
}
