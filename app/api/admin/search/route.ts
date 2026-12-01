import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi, listAllAuthUsers } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const q = (request.nextUrl.searchParams.get('q') ?? '').trim()
  if (q.length < 2) {
    return NextResponse.json({ events: [], users: [], payments: [] })
  }

  const admin = createAdminClient()
  const isUuid = UUID_REGEX.test(q)
  const sanitizedPattern = q.replace(/[%_,()]/g, '')

  let eventsQuery = admin
    .from('events')
    .select('id, name, status, date, venue, registration_slug')
    .limit(5)

  if (isUuid) {
    eventsQuery = eventsQuery.eq('id', q)
  } else {
    eventsQuery = eventsQuery.or(
      `name.ilike.%${sanitizedPattern}%,venue.ilike.%${sanitizedPattern}%,registration_slug.ilike.%${sanitizedPattern}%`
    )
  }

  let paymentsQuery = admin
    .from('payments')
    .select('id, paystack_reference, payer_email, amount_kobo, currency, status, event_id')
    .order('created_at', { ascending: false })
    .limit(5)

  if (isUuid) {
    paymentsQuery = paymentsQuery.eq('id', q)
  } else {
    paymentsQuery = paymentsQuery.or(
      `paystack_reference.ilike.%${sanitizedPattern}%,payer_email.ilike.%${sanitizedPattern}%`
    )
  }

  const capQuery = admin
    .from('event_capacity_purchases')
    .select('id, paystack_reference, payer_email, amount_kobo, currency, status, event_id')
    .or(`paystack_reference.ilike.%${sanitizedPattern}%,payer_email.ilike.%${sanitizedPattern}%`)
    .order('created_at', { ascending: false })
    .limit(3)

  const [eventsRes, paymentsRes, capRes, authUsers] = await Promise.all([
    eventsQuery,
    paymentsQuery,
    capQuery,
    listAllAuthUsers(admin, 3000),
  ])

  const lowerQ = q.toLowerCase()
  const matchedUsers = authUsers
    .filter((u) => {
      const emailMatch = (u.email ?? '').toLowerCase().includes(lowerQ)
      const fullName = String((u.user_metadata as Record<string, unknown> | undefined)?.full_name ?? '').toLowerCase()
      return emailMatch || fullName.includes(lowerQ) || u.id.toLowerCase() === lowerQ
    })
    .slice(0, 5)
    .map((u) => ({
      id: u.id,
      email: u.email ?? '',
      fullName: (u.user_metadata as Record<string, unknown> | undefined)?.full_name ?? null,
      bannedUntil: u.banned_until ?? null,
    }))

  const combinedPayments = [
    ...(paymentsRes.data ?? []).map((p) => ({ ...p, kind: 'ticket' as const })),
    ...(capRes.data ?? []).map((c) => ({ ...c, kind: 'capacity' as const })),
  ].slice(0, 6)

  return NextResponse.json({
    events: eventsRes.data ?? [],
    users: matchedUsers,
    payments: combinedPayments,
  })
}
