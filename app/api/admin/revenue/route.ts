import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/admin'
import { fetchRevenueStats } from '@/lib/supabase/revenue-stats'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const searchParams = request.nextUrl.searchParams
  const from = searchParams.get('from') || undefined
  const to = searchParams.get('to') || undefined
  const currency = searchParams.get('currency') || 'NGN'

  try {
    const stats = await fetchRevenueStats(from, to, currency)
    return NextResponse.json(stats)
  } catch (err) {
    console.error('[api/admin/revenue] Error fetching revenue stats:', err)
    return NextResponse.json({ error: 'Failed to compute revenue statistics' }, { status: 500 })
  }
}
