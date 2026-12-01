import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { replayPaystackWebhookEvent } from '@/lib/admin/webhook-replay'

export const dynamic = 'force-dynamic'

const replaySchema = z.object({
  webhookEventId: z.string().uuid('Invalid webhook event ID'),
  reason: z.string().trim().max(500).optional(),
})

export async function POST(request: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = replaySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request payload' },
      { status: 400 }
    )
  }

  const result = await replayPaystackWebhookEvent(parsed.data.webhookEventId)

  await logAdminAction({
    adminUser,
    action: 'webhook.replay',
    targetType: 'webhook_event',
    targetId: parsed.data.webhookEventId,
    targetLabel: parsed.data.webhookEventId,
    reason: parsed.data.reason ?? 'Manual webhook replay from admin console',
    metadata: { ok: result.ok, outcome: result.outcome ?? null, error: result.error ?? null },
    request,
  })

  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? 'Replay failed' }, { status: 400 })
  }

  return NextResponse.json({ success: true, outcome: result.outcome })
}
