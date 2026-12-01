import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { runSettlementReconciliation } from '@/lib/admin/settlements-engine'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  try {
    const summary = await runSettlementReconciliation()

    await logAdminAction({
      adminUser,
      action: 'settlement.reconcile',
      targetType: 'platform',
      targetLabel: 'Paystack Settlements',
      reason: 'Manual settlement reconciliation triggered from admin console',
      metadata: {
        processed: summary.processed,
        totalNewSettlements: summary.totalNewSettlements,
        totalDiscrepancies: summary.totalDiscrepancies,
      },
      request,
    })

    return NextResponse.json(summary)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Settlement reconciliation failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
