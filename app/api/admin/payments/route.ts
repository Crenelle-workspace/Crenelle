import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi, listAllAuthUsers } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const searchParams = request.nextUrl.searchParams
  const tab = searchParams.get('tab') ?? 'transactions'
  const q = (searchParams.get('q') ?? '').trim()
  const status = searchParams.get('status') ?? 'all'
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(searchParams.get('pageSize') ?? '20', 10) || 20))

  const admin = createAdminClient()
  const pendingCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()

  const [openDisputesRes, discrepancyRes, stuckPendingRes] = await Promise.all([
    admin.from('payments').select('*', { count: 'exact', head: true }).eq('status', 'disputed'),
    admin.from('settlements').select('*', { count: 'exact', head: true }).eq('status', 'DISCREPANCY'),
    admin
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending')
      .lt('created_at', pendingCutoff),
  ])

  const badges = {
    openDisputes: openDisputesRes.count ?? 0,
    discrepancySettlements: discrepancyRes.count ?? 0,
    stuckPendingCount: stuckPendingRes.count ?? 0,
  }

  const fromIdx = (page - 1) * pageSize
  const toIdx = fromIdx + pageSize - 1

  if (tab === 'transactions' || tab === 'disputes') {
    let query = admin
      .from('payments')
      .select(
        'id, event_id, paystack_reference, amount_kobo, net_crenelle_revenue_kobo, organiser_amount_kobo, currency, status, payer_email, payer_name, paystack_channel, paid_at, created_at, events(id, name)',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })

    if (tab === 'disputes') {
      query = query.eq('status', 'disputed')
    } else if (status !== 'all') {
      query = query.eq('status', status)
    }

    if (q) {
      const clean = q.replace(/[%_,()]/g, '')
      query = query.or(
        `paystack_reference.ilike.%${clean}%,payer_email.ilike.%${clean}%,payer_name.ilike.%${clean}%`
      )
    }

    query = query.range(fromIdx, toIdx)
    const { data, count, error } = await query
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    let rows = (data ?? []).map((p) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const evt = p.events as any
      return {
        ...p,
        eventName: evt?.name ?? 'Unknown Event',
      }
    })

    if (tab === 'disputes' && rows.length > 0) {
      const refs = rows.map((r) => r.paystack_reference).filter(Boolean)
      const { data: webhookRows } = await admin
        .from('webhook_events')
        .select('paystack_reference, event_type, raw_payload, received_at')
        .in('paystack_reference', refs)
        .in('event_type', ['charge.dispute.create', 'charge.dispute.resolve'])
        .order('received_at', { ascending: false })

      const disputeMap = new Map<string, unknown>()
      for (const w of webhookRows ?? []) {
        if (w.paystack_reference && !disputeMap.has(w.paystack_reference)) {
          disputeMap.set(w.paystack_reference, w.raw_payload)
        }
      }

      rows = rows.map((r) => ({
        ...r,
        disputePayload: disputeMap.get(r.paystack_reference) ?? null,
      }))
    }

    return NextResponse.json({
      items: rows,
      total: count ?? rows.length,
      page,
      pageSize,
      badges,
    })
  }

  if (tab === 'capacity') {
    let query = admin
      .from('event_capacity_purchases')
      .select(
        'id, event_id, organizer_id, paystack_reference, blocks_purchased, seats_added, amount_kobo, net_crenelle_revenue_kobo, currency, status, payer_email, paystack_channel, paid_at, created_at, events(id, name)',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })

    if (status !== 'all') {
      query = query.eq('status', status)
    }
    if (q) {
      const clean = q.replace(/[%_,()]/g, '')
      query = query.or(`paystack_reference.ilike.%${clean}%,payer_email.ilike.%${clean}%`)
    }

    query = query.range(fromIdx, toIdx)
    const { data, count, error } = await query
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const rows = (data ?? []).map((c) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const evt = c.events as any
      return {
        ...c,
        eventName: evt?.name ?? 'Unknown Event',
      }
    })

    return NextResponse.json({
      items: rows,
      total: count ?? rows.length,
      page,
      pageSize,
      badges,
    })
  }

  if (tab === 'settlements') {
    let query = admin
      .from('settlements')
      .select('*', { count: 'exact' })
      .order('settlement_date', { ascending: false })

    if (status !== 'all') {
      query = query.eq('status', status)
    }
    if (q) {
      const clean = q.replace(/[%_,()]/g, '')
      query = query.or(`paystack_settlement_id.ilike.%${clean}%,transfer_reference.ilike.%${clean}%`)
    }

    query = query.range(fromIdx, toIdx)
    const [{ data, count, error }, authUsers] = await Promise.all([
      query,
      listAllAuthUsers(admin),
    ])

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const emailMap = new Map(authUsers.map((u) => [u.id, u.email ?? '']))
    const settlementIds = (data ?? []).map((s) => s.id)
    const txnCounts = new Map<string, number>()

    if (settlementIds.length > 0) {
      const { data: txRows } = await admin
        .from('settlement_transactions')
        .select('settlement_id')
        .in('settlement_id', settlementIds)
      for (const t of txRows ?? []) {
        txnCounts.set(t.settlement_id, (txnCounts.get(t.settlement_id) ?? 0) + 1)
      }
    }

    const rows = (data ?? []).map((s) => ({
      ...s,
      organizerEmail: emailMap.get(s.organizer_id) ?? s.organizer_id,
      transactionCount: txnCounts.get(s.id) ?? 0,
    }))

    return NextResponse.json({
      items: rows,
      total: count ?? rows.length,
      page,
      pageSize,
      badges,
    })
  }

  return NextResponse.json({ error: 'Invalid tab parameter' }, { status: 400 })
}
