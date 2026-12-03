import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi, listAllAuthUsers, isAdminEmail } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

function isUserBanned(bannedUntil: string | null | undefined): boolean {
  if (!bannedUntil) return false
  const ts = new Date(bannedUntil).getTime()
  return Number.isFinite(ts) && ts > Date.now()
}

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const searchParams = request.nextUrl.searchParams
  const q = (searchParams.get('q') ?? '').trim().toLowerCase()
  const filter = searchParams.get('filter') ?? 'all'
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(searchParams.get('pageSize') ?? '20', 10) || 20))

  const admin = createAdminClient()

  const [authUsers, orgSettingsRes, paymentSettingsRes, eventsRes, revenueRes] = await Promise.all([
    listAllAuthUsers(admin),
    admin.from('organizer_settings').select('organizer_id, org_name, default_currency, default_timezone'),
    admin
      .from('organizer_payment_settings')
      .select(
        'organizer_id, paystack_subaccount_code, bank_name, account_number, account_name, is_verified, platform_fee_percent, custom_fee_override'
      ),
    admin.from('events').select('id, organizer_id'),
    admin.from('v_event_revenue').select('organizer_id, gmv_kobo, currency'),
  ])

  const orgMap = new Map(
    (orgSettingsRes.data ?? []).map((o) => [o.organizer_id, o])
  )
  const payMap = new Map(
    (paymentSettingsRes.data ?? []).map((p) => [p.organizer_id, p])
  )

  const eventCountMap = new Map<string, number>()
  for (const e of eventsRes.data ?? []) {
    eventCountMap.set(e.organizer_id, (eventCountMap.get(e.organizer_id) ?? 0) + 1)
  }

  const gmvByOrgMap = new Map<string, number>()
  for (const r of revenueRes.data ?? []) {
    if (r.organizer_id) {
      gmvByOrgMap.set(
        r.organizer_id,
        (gmvByOrgMap.get(r.organizer_id) ?? 0) + Number(r.gmv_kobo ?? 0)
      )
    }
  }

  const enriched = authUsers.map((u) => {
    const org = orgMap.get(u.id)
    const pay = payMap.get(u.id)
    const banned = isUserBanned(u.banned_until)
    const emailConfirmed = Boolean(u.email_confirmed_at)
    const fullName =
      typeof (u.user_metadata as Record<string, unknown> | undefined)?.full_name === 'string'
        ? String((u.user_metadata as Record<string, unknown>).full_name)
        : null

    return {
      id: u.id,
      email: u.email ?? '',
      fullName,
      orgName: org?.org_name ?? null,
      isAdmin: isAdminEmail(u.email),
      emailConfirmed,
      banned,
      bannedUntil: u.banned_until ?? null,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      eventsCount: eventCountMap.get(u.id) ?? 0,
      gmvKobo: gmvByOrgMap.get(u.id) ?? 0,
      payout: pay
        ? {
            subaccountCode: pay.paystack_subaccount_code,
            bankName: pay.bank_name,
            accountNumber: pay.account_number,
            accountName: pay.account_name,
            isVerified: pay.is_verified,
            platformFeePercent: Number(pay.platform_fee_percent),
            customFeeOverride: Boolean(pay.custom_fee_override),
          }
        : null,
    }
  })

  const summary = {
    totalUsers: enriched.length,
    verifiedPayouts: enriched.filter((u) => u.payout?.isVerified).length,
    customFeeOverrides: enriched.filter((u) => u.payout?.customFeeOverride).length,
    suspendedCount: enriched.filter((u) => u.banned).length,
    unconfirmedCount: enriched.filter((u) => !u.emailConfirmed).length,
  }

  const filtered = enriched
    .filter((u) => {
      if (filter === 'verified_payout' && !u.payout?.isVerified) return false
      if (filter === 'unverified' && u.payout?.isVerified) return false
      if (filter === 'banned' && !u.banned) return false
      if (filter === 'unconfirmed' && u.emailConfirmed) return false
      if (filter === 'custom_fee' && !u.payout?.customFeeOverride) return false

      if (q) {
        const hay = `${u.email} ${u.fullName ?? ''} ${u.orgName ?? ''} ${u.id} ${u.payout?.subaccountCode ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  const total = filtered.length
  const start = (page - 1) * pageSize
  const paginated = filtered.slice(start, start + pageSize)

  return NextResponse.json({
    users: paginated,
    total,
    page,
    pageSize,
    summary,
  })
}
