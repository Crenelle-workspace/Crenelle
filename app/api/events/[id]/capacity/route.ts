import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getEventAccess } from '@/lib/team-access'
import { fetchEventSeatUsage } from '@/lib/seat-allowance'
import * as Sentry from '@sentry/nextjs'

export const dynamic = 'force-dynamic'

/**
 * GET /api/events/[id]/capacity
 *
 * Returns current access-seat usage and capacity purchase history for an event.
 * Auth: event owner or co-host member (purchase history restricted to owner / co_organiser).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params
  if (!eventId) {
    return NextResponse.json({ error: 'Event ID is required' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const access = await getEventAccess(eventId)
  if (!access.role) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const admin = createAdminClient()

  try {
    const [seatUsage, purchasesRes] = await Promise.all([
      fetchEventSeatUsage(admin, eventId),
      access.canManageGuests
        ? admin
            .from('event_capacity_purchases')
            .select(
              'id, paystack_reference, blocks_purchased, seats_added, amount_kobo, currency, status, paid_at, created_at'
            )
            .eq('event_id', eventId)
            .in('status', ['paid', 'refunded'])
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ])

    if (!seatUsage) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 })
    }

    return NextResponse.json({
      seatUsage,
      purchases: purchasesRes.data ?? [],
      canPurchase: access.canManageGuests,
    })
  } catch (err) {
    Sentry.captureException(err, { extra: { eventId, context: 'get_event_capacity' } })
    return NextResponse.json({ error: 'Failed to load seat capacity' }, { status: 500 })
  }
}
