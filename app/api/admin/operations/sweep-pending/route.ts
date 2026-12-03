import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { runPendingPaymentsSweep } from '@/lib/admin/pending-payments-engine'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  try {
    const summary = await runPendingPaymentsSweep()

    await logAdminAction({
      adminUser,
      action: 'payment.sweep_pending',
      targetType: 'platform',
      targetLabel: 'Pending Payments Queue',
      reason: 'Manual stuck-payment verification sweep triggered from admin console',
      metadata: {
        processed: summary.processed,
        total: summary.total,
      },
      request,
    })

    return NextResponse.json(summary)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Pending payment sweep failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
