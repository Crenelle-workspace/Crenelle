import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/admin'
import { fetchAdminStats } from '@/lib/supabase/admin-stats'

// Always fresh — this is a live polling endpoint
export const dynamic = 'force-dynamic'

export async function GET() {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const stats = await fetchAdminStats()
  return NextResponse.json(stats)
}
