import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyTransaction } from '@/lib/paystack'
import * as Sentry from '@sentry/nextjs'

export const dynamic = 'force-dynamic'

/**
 * GET /api/events/[id]/capacity/verify?reference={ref}
 *
 * Redirect callback fallback for self-service capacity block purchases.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params
  const reference = request.nextUrl.searchParams.get('reference')
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.APP_URL || request.nextUrl.origin)

  if (!reference || !eventId) {
    return NextResponse.redirect(`${appUrl}/events/${eventId ?? ''}?capacity=error`)
  }

  const admin = createAdminClient()
  const { data: purchase, error: dbError } = await admin
    .from('event_capacity_purchases')
    .select('status, event_id, seats_added')
    .eq('paystack_reference', reference)
    .maybeSingle()

  if (dbError) {
    Sentry.captureException(dbError, {
      extra: { reference, eventId, context: 'capacity_verify_db_lookup' },
    })
  }

  if (purchase?.status === 'paid') {
    return NextResponse.redirect(
      `${appUrl}/events/${purchase.event_id}?capacity=success&seats=${purchase.seats_added}`
    )
  }

  if (purchase?.status === 'failed' || purchase?.status === 'abandoned') {
    return NextResponse.redirect(`${appUrl}/events/${eventId}?capacity=failed`)
  }

  const { data: txn, error: paystackError } = await verifyTransaction(reference)
  if (paystackError || !txn) {
    Sentry.captureMessage('[Capacity Verify] Paystack verification failed', {
      level: 'error',
      extra: { reference, eventId, error: paystackError },
    })
    return NextResponse.redirect(`${appUrl}/events/${eventId}?capacity=error`)
  }

  if (txn.status === 'success') {
    const { data: rpcResult, error: rpcError } = await admin.rpc(
      'process_capacity_purchase_success',
      {
        p_reference: reference,
        p_paystack_transaction_id: txn.id,
        p_channel: txn.channel,
        p_paid_at: txn.paid_at ?? new Date().toISOString(),
        p_amount_kobo: txn.amount,
        p_paystack_fee_kobo: typeof txn.fees === 'number' ? txn.fees : null,
      }
    )

    if (rpcError) {
      Sentry.captureException(rpcError, {
        extra: { reference, eventId, context: 'capacity_verify_rpc' },
      })
      return NextResponse.redirect(`${appUrl}/events/${eventId}?capacity=error`)
    }

    const result = rpcResult as { outcome?: string; seats_added?: number } | null
    if (result?.outcome === 'amount_mismatch') {
      return NextResponse.redirect(`${appUrl}/events/${eventId}?capacity=failed`)
    }

    const seatsAdded = result?.seats_added ?? purchase?.seats_added ?? 0
    return NextResponse.redirect(
      `${appUrl}/events/${eventId}?capacity=success&seats=${seatsAdded}`
    )
  }

  if (txn.status === 'failed' || txn.status === 'abandoned') {
    await admin
      .from('event_capacity_purchases')
      .update({
        status: txn.status === 'abandoned' ? 'abandoned' : 'failed',
        webhook_received_at: new Date().toISOString(),
      })
      .eq('paystack_reference', reference)
      .eq('status', 'pending')

    return NextResponse.redirect(`${appUrl}/events/${eventId}?capacity=failed`)
  }

  return NextResponse.redirect(`${appUrl}/events/${eventId}?capacity=pending`)
}
