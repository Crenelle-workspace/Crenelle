import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi, adminAllowlist, logAdminAction } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const settingsPatchSchema = z.discriminatedUnion('section', [
  z.object({
    section: z.literal('tax'),
    vatPercent: z.number().min(0).max(50),
    whtPercent: z.number().min(0).max(50),
    whtThresholdNaira: z.number().min(0).max(100_000_000),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
  z.object({
    section: z.literal('pricing'),
    freeSeatLimitEffectiveAt: z.string().datetime({ offset: true }),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  }),
])

export async function GET() {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  const admin = createAdminClient()
  const [{ data: taxRows, error: taxErr }, { data: pricingRows, error: pricingErr }] =
    await Promise.all([
      admin.from('platform_tax_settings').select('key, value, description, updated_at'),
      admin.from('platform_pricing_settings').select('key, value_text, description, updated_at'),
    ])

  if (taxErr || pricingErr) {
    return NextResponse.json(
      { error: taxErr?.message ?? pricingErr?.message ?? 'Failed to load settings' },
      { status: 500 }
    )
  }

  const taxMap = new Map((taxRows ?? []).map((r) => [r.key, r]))
  const pricingMap = new Map((pricingRows ?? []).map((r) => [r.key, r]))

  return NextResponse.json({
    tax: {
      vatPercent: Number(taxMap.get('vat_percent')?.value ?? 7.5),
      whtPercent: Number(taxMap.get('wht_percent')?.value ?? 5.0),
      whtThresholdKobo: Number(taxMap.get('wht_threshold_kobo')?.value ?? 1000000),
      updatedAt: taxMap.get('vat_percent')?.updated_at ?? null,
    },
    pricing: {
      freeSeatLimitEffectiveAt:
        pricingMap.get('free_seat_limit_effective_at')?.value_text ?? new Date().toISOString(),
      updatedAt: pricingMap.get('free_seat_limit_effective_at')?.updated_at ?? null,
    },
    allowlist: adminAllowlist(),
  })
}

export async function PATCH(request: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdminApi()
  if (errorResponse) return errorResponse

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = settingsPatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid settings payload' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const payload = parsed.data

  if (payload.section === 'tax') {
    const { data: beforeRows } = await admin
      .from('platform_tax_settings')
      .select('key, value')

    const thresholdKobo = Math.round(payload.whtThresholdNaira * 100)
    const rowsToUpsert = [
      {
        key: 'vat_percent',
        value: payload.vatPercent,
        description: 'Nigerian Value Added Tax (VAT) percentage applied to platform fee revenue',
      },
      {
        key: 'wht_percent',
        value: payload.whtPercent,
        description: 'Withholding Tax (WHT) percentage applicable to organizer disbursements',
      },
      {
        key: 'wht_threshold_kobo',
        value: thresholdKobo,
        description: 'WHT monthly threshold per organizer in kobo',
      },
    ]

    const { error: upsertErr } = await admin
      .from('platform_tax_settings')
      .upsert(rowsToUpsert, { onConflict: 'key' })

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 500 })
    }

    await logAdminAction({
      adminUser,
      action: 'settings.update_tax',
      targetType: 'platform_settings',
      targetId: 'tax',
      targetLabel: 'Platform Tax Rules',
      reason: payload.reason,
      metadata: {
        before: beforeRows ?? [],
        after: {
          vatPercent: payload.vatPercent,
          whtPercent: payload.whtPercent,
          whtThresholdKobo: thresholdKobo,
        },
      },
      request,
    })

    return NextResponse.json({ success: true })
  }

  // pricing section
  const { data: beforeRow } = await admin
    .from('platform_pricing_settings')
    .select('key, value_text')
    .eq('key', 'free_seat_limit_effective_at')
    .maybeSingle()

  const { error: upsertErr } = await admin.from('platform_pricing_settings').upsert(
    {
      key: 'free_seat_limit_effective_at',
      value_text: payload.freeSeatLimitEffectiveAt,
      description:
        'ISO timestamp at/after which newly created events receive included_free_seats = 100 under v2_2026 pricing.',
    },
    { onConflict: 'key' }
  )

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 })
  }

  await logAdminAction({
    adminUser,
    action: 'settings.update_pricing',
    targetType: 'platform_settings',
    targetId: 'pricing',
    targetLabel: 'Free Seat Limit Effective Date',
    reason: payload.reason,
    metadata: {
      before: beforeRow?.value_text ?? null,
      after: payload.freeSeatLimitEffectiveAt,
    },
    request,
  })

  return NextResponse.json({ success: true })
}
