import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

function sanitizeCsvCell(val: unknown): string {
  const str = String(val ?? '')
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return `"${safe.replace(/"/g, '""')}"`
}

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const searchParams = request.nextUrl.searchParams
  const q = (searchParams.get('q') ?? '').trim()
  const actionPrefix = searchParams.get('actionPrefix') ?? 'all'
  const adminEmail = (searchParams.get('adminEmail') ?? '').trim()
  const format = searchParams.get('format') ?? 'json'
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(searchParams.get('pageSize') ?? '25', 10) || 25))

  const admin = createAdminClient()

  let query = admin
    .from('admin_audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (actionPrefix !== 'all') {
    query = query.ilike('action', `${actionPrefix}.%`)
  }
  if (adminEmail) {
    query = query.ilike('admin_email', `%${adminEmail.replace(/[%_,()]/g, '')}%`)
  }
  if (q) {
    const clean = q.replace(/[%_,()]/g, '')
    query = query.or(
      `admin_email.ilike.%${clean}%,action.ilike.%${clean}%,target_label.ilike.%${clean}%,reason.ilike.%${clean}%`
    )
  }

  if (format === 'csv') {
    const { data, error } = await query.limit(1000)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    const header = 'Timestamp,Admin Email,Action,Target Type,Target ID,Target Label,Reason,IP Address,Metadata'
    const lines = (data ?? []).map((row) =>
      [
        row.created_at,
        row.admin_email,
        row.action,
        row.target_type,
        row.target_id,
        row.target_label,
        row.reason,
        row.ip_address,
        JSON.stringify(row.metadata ?? {}),
      ]
        .map(sanitizeCsvCell)
        .join(',')
    )
    const csv = [header, ...lines].join('\n')
    const fileDate = new Date().toISOString().split('T')[0]

    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="crenelle-admin-audit-${fileDate}.csv"`,
      },
    })
  }

  const fromIdx = (page - 1) * pageSize
  const toIdx = fromIdx + pageSize - 1
  const { data, count, error } = await query.range(fromIdx, toIdx)

  if (error) {
    // Gracefully surface if migration 063 hasn't been applied yet
    const msg = error.message ?? ''
    if (msg.includes('admin_audit_logs') || error.code === '42P01' || error.code === 'PGRST205') {
      return NextResponse.json({
        items: [],
        total: 0,
        page,
        pageSize,
        migrationRequired: true,
      })
    }
    return NextResponse.json({ error: msg }, { status: 500 })
  }

  return NextResponse.json({
    items: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
    migrationRequired: false,
  })
}
