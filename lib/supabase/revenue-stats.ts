import { createAdminClient } from './admin'

// ── Types ──────────────────────────────────────────────────────

export interface MonthlyRevenuePoint {
  month: string // e.g. "2026-09"
  label: string // e.g. "Sep 2026"
  currency: string
  ticketValueKobo: number
  gmvKobo: number
  grossCheckoutSurchargeKobo: number
  paystackFeesKobo: number
  netCrenelleRevenueKobo: number
  platformFeeKobo: number
  organiserPayoutKobo: number
  transactionCount: number
}

export interface EventRevenueItem {
  eventId: string
  eventTitle: string
  currency: string
  ticketsSold: number
  ticketValueKobo: number
  gmvKobo: number
  grossCheckoutSurchargeKobo: number
  paystackFeesKobo: number
  netCrenelleRevenueKobo: number
  platformFeeKobo: number
  organiserAmountKobo: number
  lastPaymentAt: string | null
}

export interface TaxSettings {
  vatPercent: number
  whtPercent: number
  whtThresholdKobo: number
}

export interface TaxEstimate {
  taxablePlatformFeeKobo: number
  vatEstimateKobo: number
  totalOrganiserPayoutsKobo: number
  whtEstimateKobo: number
  vatPercent: number
  whtPercent: number
  disclaimer: string
}

export interface RevenueStatsTotals {
  ticketValueKobo: number
  gmvKobo: number
  grossCheckoutSurchargeKobo: number
  paystackFeesKobo: number
  ticketNetRevenueKobo: number
  capacityBlocksSold: number
  capacityPurchaseCount: number
  capacityGrossKobo: number
  capacityPaystackFeesKobo: number
  netCapacityRevenueKobo: number
  netCrenelleRevenueKobo: number
  platformFeeKobo: number
  organiserPayoutKobo: number
  transactionCount: number
  refundedCount: number
}

export interface PricingExperimentMetrics {
  v2EventsCount: number
  v2EventsOver100Seats: number
  v2EventsOver100FreeSeats: number
  eventsWithPurchasedCapacity: number
  totalBlocksSold: number
  totalExtraSeatsSold: number
  reviewTargetEvents: number
  reviewWindowDays: number
}

interface RawPaymentAccountingRow {
  amount_kobo?: number | null
  ticket_value_kobo?: number | null
  gross_checkout_surcharge_kobo?: number | null
  platform_fee_kobo?: number | null
  estimated_paystack_fee_kobo?: number | null
  actual_paystack_fee_kobo?: number | null
  net_crenelle_revenue_kobo?: number | null
  organiser_amount_kobo?: number | null
}

interface RawCapacityPurchaseRow {
  blocks_purchased?: number | null
  seats_added?: number | null
  amount_kobo?: number | null
  estimated_paystack_fee_kobo?: number | null
  actual_paystack_fee_kobo?: number | null
  net_crenelle_revenue_kobo?: number | null
  paid_at?: string | null
  currency?: string | null
}

function resolveRowAccounting(p: RawPaymentAccountingRow) {
  const gmvKobo = p.amount_kobo || 0
  const organiserPayoutKobo = p.organiser_amount_kobo || 0
  const ticketValueKobo = p.ticket_value_kobo ?? organiserPayoutKobo
  const grossSurchargeKobo = p.gross_checkout_surcharge_kobo ?? p.platform_fee_kobo ?? 0
  const paystackFeeKobo = p.actual_paystack_fee_kobo ?? p.estimated_paystack_fee_kobo ?? 0
  const netCrenelleRevenueKobo =
    p.net_crenelle_revenue_kobo ?? (grossSurchargeKobo - paystackFeeKobo)

  return {
    ticketValueKobo,
    gmvKobo,
    grossSurchargeKobo,
    paystackFeeKobo,
    netCrenelleRevenueKobo,
    organiserPayoutKobo,
  }
}

function resolveCapacityAccounting(c: RawCapacityPurchaseRow) {
  const grossKobo = c.amount_kobo || 0
  const paystackFeeKobo = c.actual_paystack_fee_kobo ?? c.estimated_paystack_fee_kobo ?? 0
  const netRevenueKobo = c.net_crenelle_revenue_kobo ?? (grossKobo - paystackFeeKobo)
  return {
    blocksPurchased: c.blocks_purchased || 0,
    grossKobo,
    paystackFeeKobo,
    netRevenueKobo,
  }
}

export interface SettlementSummary {
  totalSettledAmount: number // Net NGN from settlements table
  matchedCount: number
  discrepancyCount: number
  pendingCount: number
}

export interface RevenueStats {
  dateRange: {
    from: string
    to: string
  }
  currency: string // 'NGN' | 'USD' | 'ALL'
  totals: RevenueStatsTotals
  monthlyTrend: MonthlyRevenuePoint[]
  topEvents: EventRevenueItem[]
  taxEstimate: TaxEstimate
  settlementSummary: SettlementSummary
  pricingExperiment: PricingExperimentMetrics
  fetchedAt: string
}

// ── Helper Functions ───────────────────────────────────────────

function getMonthStart(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0))
}

function getMonthEnd(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999))
}

function formatMonthLabel(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// ── Main Fetcher ───────────────────────────────────────────────

/**
 * Fetches revenue statistics for admin dashboard.
 * Bypasses RLS using the admin service client.
 *
 * @param from Optional start ISO date string
 * @param to Optional end ISO date string
 * @param targetCurrency Filter by currency ('NGN', 'USD', or 'ALL')
 */
export async function fetchRevenueStats(
  from?: string,
  to?: string,
  targetCurrency: string = 'NGN'
): Promise<RevenueStats> {
  const admin = createAdminClient()

  // Default to current month if not provided
  const now = new Date()
  const startDate = from ? new Date(from) : getMonthStart(now)
  const endDate = to ? new Date(to) : getMonthEnd(now)

  const startIso = startDate.toISOString()
  const endIso = endDate.toISOString()

  // 1. Fetch Tax Settings
  const taxSettings: TaxSettings = {
    vatPercent: 7.5,
    whtPercent: 5.0,
    whtThresholdKobo: 1000000, // ₦10,000 threshold
  }

  try {
    const { data: taxData } = await admin
      .from('platform_tax_settings')
      .select('key, value')

    if (taxData && taxData.length > 0) {
      taxData.forEach((row) => {
        if (row.key === 'vat_percent') taxSettings.vatPercent = Number(row.value)
        if (row.key === 'wht_percent') taxSettings.whtPercent = Number(row.value)
        if (row.key === 'wht_threshold_kobo') taxSettings.whtThresholdKobo = Number(row.value)
      })
    }
  } catch (err) {
    console.error('[revenue-stats] Error loading tax settings:', err)
  }

  // 2. Query paid payments within date range for totals (server-side aggregation)
  let paidQuery = admin
    .from('payments')
    .select('amount_kobo, ticket_value_kobo, gross_checkout_surcharge_kobo, platform_fee_kobo, estimated_paystack_fee_kobo, actual_paystack_fee_kobo, net_crenelle_revenue_kobo, organiser_amount_kobo')
    .eq('status', 'paid')
    .gte('paid_at', startIso)
    .lte('paid_at', endIso)

  if (targetCurrency !== 'ALL') {
    paidQuery = paidQuery.eq('currency', targetCurrency)
  }

  const { data: paidData, error: paidError } = await paidQuery

  if (paidError) {
    console.error('[revenue-stats] Error fetching paid payments:', paidError)
  }

  // Count refunds separately (no amount needed — just count)
  let refundQuery = admin
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'refunded')
    .gte('paid_at', startIso)
    .lte('paid_at', endIso)

  if (targetCurrency !== 'ALL') {
    refundQuery = refundQuery.eq('currency', targetCurrency)
  }

  const { count: refundedCount } = await refundQuery

  const totals: RevenueStatsTotals = {
    ticketValueKobo: 0,
    gmvKobo: 0,
    grossCheckoutSurchargeKobo: 0,
    paystackFeesKobo: 0,
    ticketNetRevenueKobo: 0,
    capacityBlocksSold: 0,
    capacityPurchaseCount: 0,
    capacityGrossKobo: 0,
    capacityPaystackFeesKobo: 0,
    netCapacityRevenueKobo: 0,
    netCrenelleRevenueKobo: 0,
    platformFeeKobo: 0,
    organiserPayoutKobo: 0,
    transactionCount: 0,
    refundedCount: refundedCount ?? 0,
  }

  if (paidData) {
    paidData.forEach((p) => {
      const acc = resolveRowAccounting(p)
      totals.ticketValueKobo += acc.ticketValueKobo
      totals.gmvKobo += acc.gmvKobo
      totals.grossCheckoutSurchargeKobo += acc.grossSurchargeKobo
      totals.paystackFeesKobo += acc.paystackFeeKobo
      totals.ticketNetRevenueKobo += acc.netCrenelleRevenueKobo
      totals.netCrenelleRevenueKobo += acc.netCrenelleRevenueKobo
      totals.platformFeeKobo += acc.netCrenelleRevenueKobo
      totals.organiserPayoutKobo += acc.organiserPayoutKobo
      totals.transactionCount += 1
    })
  }

  // 2b. Query paid capacity block purchases within date range
  try {
    let capQuery = admin
      .from('event_capacity_purchases')
      .select('blocks_purchased, seats_added, amount_kobo, estimated_paystack_fee_kobo, actual_paystack_fee_kobo, net_crenelle_revenue_kobo, paid_at, currency')
      .eq('status', 'paid')
      .gte('paid_at', startIso)
      .lte('paid_at', endIso)

    if (targetCurrency !== 'ALL') {
      capQuery = capQuery.eq('currency', targetCurrency)
    }

    const { data: capData, error: capErr } = await capQuery
    if (!capErr && Array.isArray(capData)) {
      capData.forEach((c) => {
        const capAcc = resolveCapacityAccounting(c)
        totals.capacityBlocksSold += capAcc.blocksPurchased
        totals.capacityPurchaseCount += 1
        totals.capacityGrossKobo += capAcc.grossKobo
        totals.capacityPaystackFeesKobo += capAcc.paystackFeeKobo
        totals.netCapacityRevenueKobo += capAcc.netRevenueKobo
        totals.paystackFeesKobo += capAcc.paystackFeeKobo
        totals.netCrenelleRevenueKobo += capAcc.netRevenueKobo
        totals.platformFeeKobo += capAcc.netRevenueKobo
      })
    }
  } catch (err) {
    console.error('[revenue-stats] Error fetching capacity purchases:', err)
  }

  // 3. Fetch 6-Month Monthly Trend
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1, 0, 0, 0, 0))
  let trendQuery = admin
    .from('payments')
    .select('amount_kobo, ticket_value_kobo, gross_checkout_surcharge_kobo, platform_fee_kobo, estimated_paystack_fee_kobo, actual_paystack_fee_kobo, net_crenelle_revenue_kobo, organiser_amount_kobo, paid_at, currency')
    .eq('status', 'paid')
    .gte('paid_at', sixMonthsAgo.toISOString())

  if (targetCurrency !== 'ALL') {
    trendQuery = trendQuery.eq('currency', targetCurrency)
  }

  const { data: trendData } = await trendQuery

  // Group by month
  const monthlyMap: Record<string, MonthlyRevenuePoint> = {}

  // Pre-fill 6 months
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    monthlyMap[key] = {
      month: key,
      label: formatMonthLabel(d),
      currency: targetCurrency,
      ticketValueKobo: 0,
      gmvKobo: 0,
      grossCheckoutSurchargeKobo: 0,
      paystackFeesKobo: 0,
      netCrenelleRevenueKobo: 0,
      platformFeeKobo: 0,
      organiserPayoutKobo: 0,
      transactionCount: 0,
    }
  }

  if (trendData) {
    trendData.forEach((p) => {
      if (p.paid_at) {
        const d = new Date(p.paid_at)
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
        if (monthlyMap[key]) {
          const acc = resolveRowAccounting(p)
          monthlyMap[key].ticketValueKobo += acc.ticketValueKobo
          monthlyMap[key].gmvKobo += acc.gmvKobo
          monthlyMap[key].grossCheckoutSurchargeKobo += acc.grossSurchargeKobo
          monthlyMap[key].paystackFeesKobo += acc.paystackFeeKobo
          monthlyMap[key].netCrenelleRevenueKobo += acc.netCrenelleRevenueKobo
          monthlyMap[key].platformFeeKobo += acc.netCrenelleRevenueKobo
          monthlyMap[key].organiserPayoutKobo += acc.organiserPayoutKobo
          monthlyMap[key].transactionCount += 1
        }
      }
    })
  }

  try {
    let capTrendQuery = admin
      .from('event_capacity_purchases')
      .select('blocks_purchased, amount_kobo, estimated_paystack_fee_kobo, actual_paystack_fee_kobo, net_crenelle_revenue_kobo, paid_at, currency')
      .eq('status', 'paid')
      .gte('paid_at', sixMonthsAgo.toISOString())

    if (targetCurrency !== 'ALL') {
      capTrendQuery = capTrendQuery.eq('currency', targetCurrency)
    }

    const { data: capTrendData, error: capTrendErr } = await capTrendQuery
    if (!capTrendErr && Array.isArray(capTrendData)) {
      capTrendData.forEach((c) => {
        if (c.paid_at) {
          const d = new Date(c.paid_at)
          const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
          if (monthlyMap[key]) {
            const capAcc = resolveCapacityAccounting(c)
            monthlyMap[key].paystackFeesKobo += capAcc.paystackFeeKobo
            monthlyMap[key].netCrenelleRevenueKobo += capAcc.netRevenueKobo
            monthlyMap[key].platformFeeKobo += capAcc.netRevenueKobo
          }
        }
      })
    }
  } catch (err) {
    console.error('[revenue-stats] Error fetching capacity trend:', err)
  }

  const monthlyTrend = Object.values(monthlyMap)

  // 4. Fetch Top Earning Events — scoped to the selected date range
  let topEvents: EventRevenueItem[] = []
  try {
    let eventsQuery = admin
      .from('payments')
      .select(`
        event_id,
        amount_kobo,
        ticket_value_kobo,
        gross_checkout_surcharge_kobo,
        platform_fee_kobo,
        estimated_paystack_fee_kobo,
        actual_paystack_fee_kobo,
        net_crenelle_revenue_kobo,
        organiser_amount_kobo,
        currency,
        paid_at,
        events (
          id,
          name
        )
      `)
      .eq('status', 'paid')
      .gte('paid_at', startIso)
      .lte('paid_at', endIso)

    if (targetCurrency !== 'ALL') {
      eventsQuery = eventsQuery.eq('currency', targetCurrency)
    }

    const { data: eventsData, error: eventsErr } = await eventsQuery

    if (eventsData && !eventsErr) {
      const eventMap: Record<string, EventRevenueItem> = {}

      eventsData.forEach((row) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const evt = row.events as any
        if (!evt || !evt.id) return

        if (!eventMap[evt.id]) {
          eventMap[evt.id] = {
            eventId: evt.id,
            eventTitle: evt.name || 'Untitled Event',
            currency: row.currency || 'NGN',
            ticketsSold: 0,
            ticketValueKobo: 0,
            gmvKobo: 0,
            grossCheckoutSurchargeKobo: 0,
            paystackFeesKobo: 0,
            netCrenelleRevenueKobo: 0,
            platformFeeKobo: 0,
            organiserAmountKobo: 0,
            lastPaymentAt: row.paid_at,
          }
        }

        const item = eventMap[evt.id]
        const acc = resolveRowAccounting(row)
        item.ticketsSold += 1
        item.ticketValueKobo += acc.ticketValueKobo
        item.gmvKobo += acc.gmvKobo
        item.grossCheckoutSurchargeKobo += acc.grossSurchargeKobo
        item.paystackFeesKobo += acc.paystackFeeKobo
        item.netCrenelleRevenueKobo += acc.netCrenelleRevenueKobo
        item.platformFeeKobo += acc.netCrenelleRevenueKobo
        item.organiserAmountKobo += acc.organiserPayoutKobo
        if (row.paid_at && (!item.lastPaymentAt || new Date(row.paid_at) > new Date(item.lastPaymentAt))) {
          item.lastPaymentAt = row.paid_at
        }
      })

      topEvents = Object.values(eventMap)
        .sort((a, b) => b.netCrenelleRevenueKobo - a.netCrenelleRevenueKobo)
        .slice(0, 10)
    }
  } catch (err) {
    console.error('[revenue-stats] Error computing top events:', err)
  }

  // 5. Calculate Tax Estimates
  // VAT: applied strictly on net Crenelle revenue (ticket net fee + capacity block net revenue; excludes Paystack pass-through fees)
  const taxablePlatformFeeKobo = Math.max(0, totals.netCrenelleRevenueKobo)
  const vatEstimateKobo = Math.round(taxablePlatformFeeKobo * (taxSettings.vatPercent / 100))

  // WHT: simplified platform-wide estimate — actual WHT is per-organizer per-month.
  const totalOrganiserPayoutsKobo = totals.organiserPayoutKobo
  const whtEstimateKobo = Math.round(totalOrganiserPayoutsKobo * (taxSettings.whtPercent / 100))

  const taxEstimate: TaxEstimate = {
    taxablePlatformFeeKobo,
    vatEstimateKobo,
    totalOrganiserPayoutsKobo,
    whtEstimateKobo,
    vatPercent: taxSettings.vatPercent,
    whtPercent: taxSettings.whtPercent,
    disclaimer: 'These figures are platform-wide estimates for internal reference only. Actual WHT obligations apply per organizer. Consult a chartered accountant for actual filings.',
  }

  // 6. Fetch Settlement Summary
  const settlementSummary: SettlementSummary = {
    totalSettledAmount: 0,
    matchedCount: 0,
    discrepancyCount: 0,
    pendingCount: 0,
  }

  try {
    const { data: settlements } = await admin
      .from('settlements')
      .select('total_amount, status')

    if (settlements) {
      settlements.forEach((s) => {
        settlementSummary.totalSettledAmount += Number(s.total_amount || 0)
        if (s.status === 'MATCHED') settlementSummary.matchedCount += 1
        else if (s.status === 'DISCREPANCY') settlementSummary.discrepancyCount += 1
        else if (s.status === 'PENDING') settlementSummary.pendingCount += 1
      })
    }
  } catch (err) {
    console.error('[revenue-stats] Error fetching settlements:', err)
  }

  // 7. Fetch 90-Day / 10-Event Pricing Experiment Telemetry
  const pricingExperiment: PricingExperimentMetrics = {
    v2EventsCount: 0,
    v2EventsOver100Seats: 0,
    v2EventsOver100FreeSeats: 0,
    eventsWithPurchasedCapacity: 0,
    totalBlocksSold: 0,
    totalExtraSeatsSold: 0,
    reviewTargetEvents: 10,
    reviewWindowDays: 90,
  }

  try {
    const { data: expRow, error: expErr } = await admin
      .from('v_pricing_experiment_metrics')
      .select('*')
      .maybeSingle()

    if (!expErr && expRow) {
      pricingExperiment.v2EventsCount = Number(expRow.v2_events_count ?? 0)
      pricingExperiment.v2EventsOver100Seats = Number(expRow.v2_events_over_100_seats ?? 0)
      pricingExperiment.v2EventsOver100FreeSeats = Number(expRow.v2_events_over_100_free_seats ?? 0)
      pricingExperiment.eventsWithPurchasedCapacity = Number(expRow.events_with_purchased_capacity ?? 0)
      pricingExperiment.totalBlocksSold = Number(expRow.total_blocks_sold ?? 0)
      pricingExperiment.totalExtraSeatsSold = Number(expRow.total_extra_seats_sold ?? 0)
    }
  } catch (err) {
    console.error('[revenue-stats] Error fetching pricing experiment metrics:', err)
  }

  return {
    dateRange: {
      from: startIso,
      to: endIso,
    },
    currency: targetCurrency,
    totals,
    monthlyTrend,
    topEvents,
    taxEstimate,
    settlementSummary,
    pricingExperiment,
    fetchedAt: new Date().toISOString(),
  }
}
