import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const searchParams = request.nextUrl.searchParams
  const tab = searchParams.get('tab') ?? 'webhooks'
  const q = (searchParams.get('q') ?? '').trim()
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(searchParams.get('pageSize') ?? '20', 10) || 20))
  const fromIdx = (page - 1) * pageSize
  const toIdx = fromIdx + pageSize - 1

  const admin = createAdminClient()

  if (tab === 'webhooks') {
    const eventType = searchParams.get('eventType') ?? 'all'
    const signatureValid = searchParams.get('signatureValid') ?? 'all'
    const processed = searchParams.get('processed') ?? 'all'

    let query = admin
      .from('webhook_events')
      .select(
        'id, source, event_type, paystack_reference, raw_payload, signature_valid, processed, processing_error, idempotency_key, received_at, processed_at',
        { count: 'exact' }
      )
      .order('received_at', { ascending: false })

    if (eventType !== 'all') query = query.eq('event_type', eventType)
    if (signatureValid === 'true') query = query.eq('signature_valid', true)
    if (signatureValid === 'false') query = query.eq('signature_valid', false)
    if (processed === 'true') query = query.eq('processed', true)
    if (processed === 'false') query = query.eq('processed', false)
    if (q) {
      const clean = q.replace(/[%_,()]/g, '')
      query = query.or(`paystack_reference.ilike.%${clean}%,event_type.ilike.%${clean}%`)
    }

    const { data, count, error } = await query.range(fromIdx, toIdx)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({
      items: data ?? [],
      total: count ?? 0,
      page,
      pageSize,
    })
  }

  if (tab === 'scan_errors') {
    const severity = searchParams.get('severity') ?? 'all'
    const errorCode = searchParams.get('errorCode') ?? 'all'

    let query = admin
      .from('scan_errors')
      .select(
        'id, event_id, scanner_link_id, error_code, message, severity, raw_payload, ip_hash, created_at, events(id, name)',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })

    if (severity !== 'all') query = query.eq('severity', severity)
    if (errorCode !== 'all') query = query.eq('error_code', errorCode)
    if (q) {
      const clean = q.replace(/[%_,()]/g, '')
      query = query.or(`error_code.ilike.%${clean}%,message.ilike.%${clean}%`)
    }

    const { data, count, error } = await query.range(fromIdx, toIdx)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const items = (data ?? []).map((row) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const evt = row.events as any
      return {
        ...row,
        eventName: evt?.name ?? null,
      }
    })

    return NextResponse.json({
      items,
      total: count ?? items.length,
      page,
      pageSize,
    })
  }

  if (tab === 'emails') {
    const emailStatus = searchParams.get('emailStatus') ?? 'all'
    const provider = searchParams.get('provider') ?? 'all'
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    let query = admin
      .from('email_logs')
      .select(
        'id, event_id, recipient_email, email_type, subject, sent_at, provider, resend_email_id, zoho_request_id, opened_count, clicked_count, delivered_at, bounced_at, complained_at, events(id, name)',
        { count: 'exact' }
      )
      .order('sent_at', { ascending: false })

    if (provider !== 'all') query = query.eq('provider', provider)
    if (emailStatus === 'delivered') query = query.not('delivered_at', 'is', null)
    if (emailStatus === 'opened') query = query.gt('opened_count', 0)
    if (emailStatus === 'bounced') query = query.not('bounced_at', 'is', null)
    if (emailStatus === 'complained') query = query.not('complained_at', 'is', null)
    if (q) {
      const clean = q.replace(/[%_,()]/g, '')
      query = query.or(`recipient_email.ilike.%${clean}%,subject.ilike.%${clean}%`)
    }

    const [logsRes, sent7dRes, delivered7dRes, opened7dRes, bounced7dRes, complained7dRes] =
      await Promise.all([
        query.range(fromIdx, toIdx),
        admin.from('email_logs').select('*', { count: 'exact', head: true }).gte('sent_at', sevenDaysAgo),
        admin
          .from('email_logs')
          .select('*', { count: 'exact', head: true })
          .gte('sent_at', sevenDaysAgo)
          .not('delivered_at', 'is', null),
        admin
          .from('email_logs')
          .select('*', { count: 'exact', head: true })
          .gte('sent_at', sevenDaysAgo)
          .gt('opened_count', 0),
        admin
          .from('email_logs')
          .select('*', { count: 'exact', head: true })
          .gte('sent_at', sevenDaysAgo)
          .not('bounced_at', 'is', null),
        admin
          .from('email_logs')
          .select('*', { count: 'exact', head: true })
          .gte('sent_at', sevenDaysAgo)
          .not('complained_at', 'is', null),
      ])

    if (logsRes.error) return NextResponse.json({ error: logsRes.error.message }, { status: 500 })

    const items = (logsRes.data ?? []).map((row) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const evt = row.events as any
      return {
        ...row,
        eventName: evt?.name ?? null,
      }
    })

    return NextResponse.json({
      items,
      total: logsRes.count ?? items.length,
      page,
      pageSize,
      metrics7d: {
        sent: sent7dRes.count ?? 0,
        delivered: delivered7dRes.count ?? 0,
        opened: opened7dRes.count ?? 0,
        bounced: bounced7dRes.count ?? 0,
        complained: complained7dRes.count ?? 0,
      },
    })
  }

  if (tab === 'health') {
    const start = Date.now()
    const { error: dbErr } = await admin.from('events').select('id', { head: true, count: 'exact' })
    const dbLatencyMs = Date.now() - start

    const envChecks = [
      { key: 'NEXT_PUBLIC_SUPABASE_URL', label: 'Supabase Project URL', configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) },
      { key: 'SUPABASE_SERVICE_ROLE_KEY', label: 'Supabase Service Role', configured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) },
      { key: 'PAYSTACK_SECRET_KEY', label: 'Paystack Secret Key', configured: Boolean(process.env.PAYSTACK_SECRET_KEY) },
      { key: 'PAYSTACK_WEBHOOK_SECRET', label: 'Paystack Webhook Secret', configured: Boolean(process.env.PAYSTACK_WEBHOOK_SECRET || process.env.PAYSTACK_SECRET_KEY) },
      { key: 'RESEND_API_KEY', label: 'Resend Email Provider', configured: Boolean(process.env.RESEND_API_KEY) },
      { key: 'ZOHO_CPAAS_API_KEY', label: 'Zoho CPaaS Email Provider', configured: Boolean(process.env.ZOHO_CPAAS_API_KEY) },
      { key: 'CRON_SECRET', label: 'Vercel Cron Secret', configured: Boolean(process.env.CRON_SECRET) },
      { key: 'NEXT_PUBLIC_SENTRY_DSN', label: 'Sentry Telemetry DSN', configured: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN) },
      { key: 'ADMIN_EMAILS', label: 'Admin Allowlist', configured: Boolean(process.env.ADMIN_EMAILS) },
    ]

    const crons = [
      { path: '/api/payments/pending-check', schedule: '0 8 * * *', description: 'Daily sweep of stuck pending Paystack orders & capacity purchases' },
      { path: '/api/settlements/reconcile', schedule: '0 2 * * *', description: 'Daily Paystack subaccount settlement batch reconciliation' },
    ]

    return NextResponse.json({
      db: {
        ok: !dbErr,
        latencyMs: dbLatencyMs,
        error: dbErr?.message ?? null,
      },
      envChecks,
      crons,
      checkedAt: new Date().toISOString(),
    })
  }

  return NextResponse.json({ error: 'Invalid tab parameter' }, { status: 400 })
}
