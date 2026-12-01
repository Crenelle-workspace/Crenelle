import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi, listAllAuthUsers } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const searchParams = request.nextUrl.searchParams
  const q = (searchParams.get('q') ?? '').trim()
  const status = searchParams.get('status') ?? 'all'
  const type = searchParams.get('type') ?? 'all'
  const pricingVersion = searchParams.get('pricingVersion') ?? 'all'
  const organizerId = searchParams.get('organizerId') ?? ''
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(searchParams.get('pageSize') ?? '20', 10) || 20))

  const admin = createAdminClient()

  let query = admin
    .from('events')
    .select(
      'id, organizer_id, name, date, time, venue, status, event_type, registration_slug, pricing_version, included_free_seats, purchased_free_seats, platform_fee_percent, feature_entitlement, currency, created_at',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })

  if (status !== 'all') {
    query = query.eq('status', status)
  }
  if (type !== 'all') {
    query = query.eq('event_type', type)
  }
  if (pricingVersion !== 'all') {
    query = query.eq('pricing_version', pricingVersion)
  }
  if (organizerId) {
    query = query.eq('organizer_id', organizerId)
  }
  if (q) {
    const clean = q.replace(/[%_,()]/g, '')
    query = query.or(`name.ilike.%${clean}%,venue.ilike.%${clean}%,registration_slug.ilike.%${clean}%`)
  }

  const fromIdx = (page - 1) * pageSize
  const toIdx = fromIdx + pageSize - 1
  query = query.range(fromIdx, toIdx)

  const [{ data: eventsData, count, error }, authUsers] = await Promise.all([
    query,
    listAllAuthUsers(admin),
  ])

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const events = eventsData ?? []
  const eventIds = events.map((e) => e.id)
  const userEmailMap = new Map(authUsers.map((u) => [u.id, u.email ?? '']))

  const [invitationsRes, scannersRes, paymentsRes] =
    eventIds.length > 0
      ? await Promise.all([
          admin
            .from('invitations')
            .select('event_id, party_size')
            .in('event_id', eventIds)
            .not('status', 'in', '("cancelled","expired")'),
          admin
            .from('scanner_links')
            .select('event_id')
            .in('event_id', eventIds)
            .eq('is_active', true),
          admin
            .from('payments')
            .select('event_id, amount_kobo')
            .in('event_id', eventIds)
            .eq('status', 'paid'),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }]

  const seatsMap = new Map<string, number>()
  for (const inv of invitationsRes.data ?? []) {
    const seats = Math.max(1, Number(inv.party_size ?? 1))
    seatsMap.set(inv.event_id, (seatsMap.get(inv.event_id) ?? 0) + seats)
  }

  const scannersMap = new Map<string, number>()
  for (const s of scannersRes.data ?? []) {
    scannersMap.set(s.event_id, (scannersMap.get(s.event_id) ?? 0) + 1)
  }

  const gmvMap = new Map<string, number>()
  for (const p of paymentsRes.data ?? []) {
    gmvMap.set(p.event_id, (gmvMap.get(p.event_id) ?? 0) + Number(p.amount_kobo ?? 0))
  }

  const enriched = events.map((e) => ({
    ...e,
    organizerEmail: userEmailMap.get(e.organizer_id) ?? e.organizer_id,
    activeSeats: seatsMap.get(e.id) ?? 0,
    activeScannerLinks: scannersMap.get(e.id) ?? 0,
    gmvKobo: gmvMap.get(e.id) ?? 0,
  }))

  return NextResponse.json({
    events: enriched,
    total: count ?? enriched.length,
    page,
    pageSize,
  })
}
