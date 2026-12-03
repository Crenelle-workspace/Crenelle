import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getEventAccess } from '@/lib/team-access'
import { checkRateLimitAsync } from '@/lib/rate-limit'
import { initializeTransaction, calculatePaystackFee } from '@/lib/paystack'
import { resolveEventPricing } from '@/lib/pricing'
import { generateCapacityPurchaseReference } from '@/lib/seat-allowance'
import * as Sentry from '@sentry/nextjs'

/**
 * POST /api/events/[id]/capacity/initialize
 *
 * Self-service instant purchase of zero-value access seat blocks (₦5,000 per 100 seats).
 * Funds settle 100% into Crenelle's main Paystack account (no subaccount split).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params
  if (!eventId) {
    return NextResponse.json({ error: 'Event ID is required' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const access = await getEventAccess(eventId)
  if (!access.canManageGuests) {
    return NextResponse.json(
      { error: 'Only the event owner or a co-organiser can purchase capacity blocks.' },
      { status: 403 }
    )
  }

  const rateLimit = await checkRateLimitAsync({
    key: `cap_init:${user.id}`,
    limit: 15,
    windowMs: 15 * 60 * 1000,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many capacity checkout attempts. Please wait a few minutes and try again.' },
      { status: 429 }
    )
  }

  let body: { blocks?: number }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const blocks = Number(body.blocks)
  if (!Number.isInteger(blocks) || blocks < 1 || blocks > 500) {
    return NextResponse.json(
      { error: 'blocks must be an integer between 1 and 500' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const { data: event, error: eventError } = await admin
    .from('events')
    .select(
      'id, organizer_id, name, status, pricing_version, included_free_seats, additional_seat_block_size, additional_seat_block_price_kobo, currency'
    )
    .eq('id', eventId)
    .single()

  if (eventError || !event) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }

  if (event.status === 'ended') {
    return NextResponse.json(
      { error: 'Cannot purchase additional seat capacity for an ended event.' },
      { status: 400 }
    )
  }

  if (event.included_free_seats === null) {
    return NextResponse.json(
      { error: 'This event already has an unlimited grandfathered free-seat allowance.' },
      { status: 400 }
    )
  }

  const pricing = resolveEventPricing(event as Parameters<typeof resolveEventPricing>[0])
  const seatsPerBlock = pricing.additional_seat_block_size
  const unitPriceKobo = pricing.additional_seat_block_price_kobo
  const seatsAdded = blocks * seatsPerBlock
  const amountKobo = blocks * unitPriceKobo
  const estimatedPaystackFeeKobo = calculatePaystackFee(amountKobo)
  const netCrenelleRevenueKobo = amountKobo - estimatedPaystackFeeKobo
  const reference = generateCapacityPurchaseReference(eventId)

  const { error: insertError } = await admin.from('event_capacity_purchases').insert({
    event_id: eventId,
    organizer_id: event.organizer_id,
    purchased_by: user.id,
    paystack_reference: reference,
    blocks_purchased: blocks,
    seats_per_block: seatsPerBlock,
    seats_added: seatsAdded,
    unit_price_kobo: unitPriceKobo,
    amount_kobo: amountKobo,
    estimated_paystack_fee_kobo: estimatedPaystackFeeKobo,
    net_crenelle_revenue_kobo: netCrenelleRevenueKobo,
    currency: pricing.currency,
    status: 'pending',
    payer_email: user.email,
    metadata: {
      purchase_type: 'capacity_block',
      event_id: eventId,
      event_name: event.name,
      blocks_purchased: blocks,
      seats_added: seatsAdded,
      unit_price_kobo: unitPriceKobo,
    },
  })

  if (insertError) {
    Sentry.captureException(insertError, {
      extra: { eventId, reference, context: 'capacity_purchase_insert' },
    })
    return NextResponse.json({ error: 'Failed to create capacity purchase record' }, { status: 500 })
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.APP_URL || request.nextUrl.origin)

  const { data: paystackData, error: paystackError } = await initializeTransaction({
    email: user.email,
    amount: amountKobo,
    reference,
    callback_url: `${appUrl}/api/events/${eventId}/capacity/verify?reference=${encodeURIComponent(reference)}`,
    channels: ['card', 'bank', 'ussd', 'bank_transfer'],
    metadata: {
      purchase_type: 'capacity_block',
      event_id: eventId,
      event_name: event.name,
      blocks_purchased: blocks,
      seats_added: seatsAdded,
    },
  })

  if (paystackError || !paystackData) {
    await admin
      .from('event_capacity_purchases')
      .update({ status: 'failed' })
      .eq('paystack_reference', reference)

    Sentry.captureMessage('[Capacity Init] Failed to initialize Paystack transaction', {
      level: 'error',
      extra: { eventId, reference, error: paystackError },
    })
    return NextResponse.json(
      { error: paystackError ?? 'Failed to initialize capacity payment. Please try again.' },
      { status: 502 }
    )
  }

  return NextResponse.json({
    authorization_url: paystackData.authorization_url,
    reference,
    amount_kobo: amountKobo,
    seats_added: seatsAdded,
    blocks_purchased: blocks,
    currency: pricing.currency,
  })
}
