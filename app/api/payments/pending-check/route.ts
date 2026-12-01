import { NextRequest, NextResponse } from 'next/server'
import { runPendingPaymentsSweep } from '@/lib/admin/pending-payments-engine'
import * as Sentry from '@sentry/nextjs'

/**
 * POST /api/payments/pending-check
 *
 * Pending Order Fallback Job — §9 Production Readiness Checklist:
 *   "A fallback job calls /transaction/verify for any order stuck PENDING
 *    past normal webhook latency."
 *
 * Triggered by Vercel Cron (see vercel.json).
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
    const summary = await runPendingPaymentsSweep()
    return NextResponse.json(summary)
  } catch (err) {
    Sentry.captureException(err, { extra: { context: 'pending_check_top_level' } })
    return NextResponse.json({ error: 'Pending check failed' }, { status: 500 })
  }
}
