import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const purgeSchema = z.object({
  olderThanDays: z.number().int().min(1).max(365),
  severity: z.enum(['all', 'low', 'medium', 'high', 'critical']).default('all'),
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
})

export async function DELETE(request: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = purgeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid purge request' },
      { status: 400 }
    )
  }

  const { olderThanDays, severity, reason } = parsed.data
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000).toISOString()

  const admin = createAdminClient()
  let query = admin.from('scan_errors').delete().lt('created_at', cutoff)
  if (severity !== 'all') {
    query = query.eq('severity', severity)
  }

  const { data: deletedRows, error } = await query.select('id')
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const deletedCount = deletedRows?.length ?? 0

  await logAdminAction({
    adminUser,
    action: 'scan_errors.purge',
    targetType: 'scan_errors',
    targetLabel: `${severity} > ${olderThanDays}d`,
    reason,
    metadata: { olderThanDays, severity, cutoff, deletedCount },
    request,
  })

  return NextResponse.json({ success: true, deletedCount })
}
