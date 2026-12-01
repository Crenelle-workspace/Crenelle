import { NextRequest, NextResponse } from 'next/server'
import { runSettlementReconciliation } from '@/lib/admin/settlements-engine'
import * as Sentry from '@sentry/nextjs'

/**
 * POST /api/settlements/reconcile
 *
 * Settlement Reconciliation Engine — §6 of the Paystack Architecture Guide v2.
 *
 * Triggered by Vercel Cron (see vercel.json).
 * Can also be triggered manually by POSTing with the CRON_SECRET header.
 */
export async function GET(request: NextRequest) {
  return POST(request)
}

export async function POST(request: NextRequest) {
  // ── Auth: Vercel Cron or manual admin trigger ────────────────
  const authHeader = request.headers.get('Authorization')
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const summary = await runSettlementReconciliation()
    return NextResponse.json(summary)
  } catch (err) {
    Sentry.captureException(err, { extra: { context: 'settlement_reconciliation_top_level' } })
    return NextResponse.json({ error: 'Reconciliation failed' }, { status: 500 })
  }
}
