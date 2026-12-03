import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifySinglePaymentByReference } from '@/lib/admin/pending-payments-engine'

export const dynamic = 'force-dynamic'

const verifySchema = z.object({
  kind: z.enum(['ticket', 'capacity']).optional(),
})

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const { id } = await context.params

  let parsedKind: 'ticket' | 'capacity' | undefined
  try {
    const raw = await request.text()
    if (raw.trim()) {
      const parsed = verifySchema.safeParse(JSON.parse(raw))
      if (parsed.success) parsedKind = parsed.data.kind
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const admin = createAdminClient()
  let reference: string | null = null
  let kind: 'ticket' | 'capacity' = parsedKind ?? 'ticket'

  if (kind === 'capacity') {
    const { data: cap } = await admin
      .from('event_capacity_purchases')
      .select('paystack_reference')
      .eq('id', id)
      .maybeSingle()
    reference = cap?.paystack_reference ?? null
  } else {
    const { data: pay } = await admin
      .from('payments')
      .select('paystack_reference')
      .eq('id', id)
      .maybeSingle()
    if (pay?.paystack_reference) {
      reference = pay.paystack_reference
    } else if (!parsedKind) {
      const { data: cap } = await admin
        .from('event_capacity_purchases')
        .select('paystack_reference')
        .eq('id', id)
        .maybeSingle()
      if (cap?.paystack_reference) {
        reference = cap.paystack_reference
        kind = 'capacity'
      }
    }
  }

  if (!reference) {
    return NextResponse.json({ error: 'Payment record not found' }, { status: 404 })
  }

  const result = await verifySinglePaymentByReference(reference, kind)

  await logAdminAction({
    adminUser,
    action: 'payment.verify',
    targetType: kind === 'capacity' ? 'capacity_purchase' : 'payment',
    targetId: id,
    targetLabel: reference,
    reason: 'Manual Paystack verification triggered by admin',
    metadata: { ...result, kind },
    request,
  })

  return NextResponse.json({ success: true, result })
}
