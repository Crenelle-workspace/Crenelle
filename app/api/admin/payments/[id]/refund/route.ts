import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { createRefund } from '@/lib/paystack'

export const dynamic = 'force-dynamic'

const refundSchema = z.object({
  amountKobo: z.number().int().positive().optional(),
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
})

export async function POST(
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

  const parsed = refundSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid refund request' },
      { status: 400 }
    )
  }

  const { amountKobo, reason } = parsed.data
  const admin = createAdminClient()

  const { data: payment, error: lookupErr } = await admin
    .from('payments')
    .select('id, paystack_reference, amount_kobo, currency, status, attendee_id, event_id, metadata')
    .eq('id', id)
    .maybeSingle()

  if (lookupErr) {
    return NextResponse.json({ error: lookupErr.message }, { status: 500 })
  }
  if (!payment) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  }
  if (payment.status !== 'paid') {
    return NextResponse.json(
      { error: `Only paid transactions can be refunded (current status: ${payment.status})` },
      { status: 400 }
    )
  }
  if (amountKobo !== undefined && amountKobo > payment.amount_kobo) {
    return NextResponse.json(
      { error: 'Refund amount cannot exceed original paid amount' },
      { status: 400 }
    )
  }

  const { data: refundRes, error: refundErr } = await createRefund({
    transaction: payment.paystack_reference,
    amount: amountKobo,
    currency: payment.currency || 'NGN',
    merchant_note: reason,
  })

  if (refundErr || !refundRes) {
    return NextResponse.json(
      { error: refundErr ?? 'Paystack refund request failed' },
      { status: 502 }
    )
  }

  const isFullRefund = !amountKobo || amountKobo >= payment.amount_kobo
  const nextMetadata = {
    ...(payment.metadata ?? {}),
    last_admin_refund: {
      paystack_refund_id: refundRes.id,
      amount_kobo: amountKobo ?? payment.amount_kobo,
      reason,
      refunded_at: new Date().toISOString(),
    },
  }

  if (isFullRefund) {
    await admin
      .from('payments')
      .update({
        status: 'refunded',
        metadata: nextMetadata,
      })
      .eq('id', payment.id)

    if (payment.attendee_id && payment.event_id) {
      await admin
        .from('invitations')
        .update({ payment_status: 'refunded' })
        .eq('attendee_id', payment.attendee_id)
        .eq('event_id', payment.event_id)
    }
  } else {
    await admin
      .from('payments')
      .update({ metadata: nextMetadata })
      .eq('id', payment.id)
  }

  await logAdminAction({
    adminUser,
    action: 'payment.refund',
    targetType: 'payment',
    targetId: payment.id,
    targetLabel: payment.paystack_reference,
    reason,
    metadata: {
      isFullRefund,
      amountKobo: amountKobo ?? payment.amount_kobo,
      currency: payment.currency,
      paystackRefundId: refundRes.id,
      paystackStatus: refundRes.status,
    },
    request,
  })

  return NextResponse.json({
    success: true,
    isFullRefund,
    refund: refundRes,
  })
}
