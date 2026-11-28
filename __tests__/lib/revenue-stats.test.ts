import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

import { createAdminClient } from '@/lib/supabase/admin'
import { fetchRevenueStats } from '@/lib/supabase/revenue-stats'

const mockCreateAdminClient = createAdminClient as ReturnType<typeof vi.fn>

describe('lib/supabase/revenue-stats', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('separates gross checkout surcharge, actual Paystack fees, and net Crenelle revenue for VAT', async () => {
    const mockPayments = [
      {
        amount_kobo: 535_000, // ₦5,350 buyer total
        ticket_value_kobo: 500_000, // ₦5,000 ticket
        gross_checkout_surcharge_kobo: 35_000,
        platform_fee_kobo: 35_000,
        estimated_paystack_fee_kobo: 18_025,
        actual_paystack_fee_kobo: 18_025,
        net_crenelle_revenue_kobo: 16_975,
        organiser_amount_kobo: 500_000,
        status: 'paid',
        currency: 'NGN',
        paid_at: new Date().toISOString(),
      },
      {
        amount_kobo: 1_058_000, // ₦10,580 buyer total
        ticket_value_kobo: 1_000_000, // ₦10,000 ticket
        gross_checkout_surcharge_kobo: 58_000,
        platform_fee_kobo: 58_000,
        estimated_paystack_fee_kobo: 25_870,
        actual_paystack_fee_kobo: 25_870,
        net_crenelle_revenue_kobo: 32_130,
        organiser_amount_kobo: 1_000_000,
        status: 'paid',
        currency: 'NGN',
        paid_at: new Date().toISOString(),
      },
    ]

    const mockTaxSettings = [
      { key: 'vat_percent', value: 7.5 },
      { key: 'wht_percent', value: 5.0 },
      { key: 'wht_threshold_kobo', value: 1_000_000 },
    ]

    const mockAdmin = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'platform_tax_settings') {
          return {
            select: vi.fn().mockResolvedValue({ data: mockTaxSettings, error: null }),
          }
        }
        if (table === 'payments') {
          return {
            select: vi.fn().mockReturnThis(),
            gte: vi.fn().mockReturnThis(),
            lte: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            limit: vi.fn().mockResolvedValue({ data: mockPayments, error: null }),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            then: (resolve: any) => resolve({ data: mockPayments, error: null }),
          }
        }
        if (table === 'settlements') {
          return {
            select: vi.fn().mockResolvedValue({
              data: [{ total_amount: 15000.0, status: 'MATCHED' }],
              error: null,
            }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          gte: vi.fn().mockReturnThis(),
          lte: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          then: (resolve: any) => resolve({ data: [], error: null }),
        }
      }),
    }

    mockCreateAdminClient.mockReturnValue(mockAdmin)

    const stats = await fetchRevenueStats(undefined, undefined, 'NGN')

    expect(stats.currency).toBe('NGN')
    expect(stats.totals.ticketValueKobo).toBe(1_500_000)
    expect(stats.totals.gmvKobo).toBe(1_593_000)
    expect(stats.totals.grossCheckoutSurchargeKobo).toBe(93_000)
    expect(stats.totals.paystackFeesKobo).toBe(43_895)
    expect(stats.totals.ticketNetRevenueKobo).toBe(49_105)
    expect(stats.totals.netCapacityRevenueKobo).toBe(0)
    expect(stats.totals.netCrenelleRevenueKobo).toBe(49_105)
    expect(stats.totals.platformFeeKobo).toBe(49_105)
    expect(stats.totals.organiserPayoutKobo).toBe(1_500_000)
    expect(stats.totals.transactionCount).toBe(2)

    // VAT must be calculated on NET Crenelle revenue (49,105), NOT gross surcharge (93,000)
    expect(stats.taxEstimate.taxablePlatformFeeKobo).toBe(49_105)
    expect(stats.taxEstimate.vatEstimateKobo).toBe(Math.round(49_105 * 0.075))
    expect(stats.taxEstimate.whtEstimateKobo).toBe(75_000)
    expect(stats.taxEstimate.disclaimer).toContain('Consult a chartered accountant')
  })

  it('includes paid capacity block net revenue in Crenelle net income, VAT, and 90-day experiment telemetry', async () => {
    const nowIso = new Date().toISOString()
    const mockCapacityPurchases = [
      {
        blocks_purchased: 2,
        seats_added: 200,
        amount_kobo: 1_000_000, // ₦10,000 gross
        estimated_paystack_fee_kobo: 25_000,
        actual_paystack_fee_kobo: 25_000, // ₦250 Paystack fee
        net_crenelle_revenue_kobo: 975_000, // ₦9,750 net Crenelle income
        paid_at: nowIso,
        currency: 'NGN',
      },
    ]

    const mockExperimentRow = {
      v2_events_count: 18,
      v2_events_over_100_seats: 6,
      v2_events_over_100_free_seats: 4,
      events_with_purchased_capacity: 3,
      total_blocks_sold: 5,
      total_extra_seats_sold: 500,
    }

    const mockAdmin = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'event_capacity_purchases') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            gte: vi.fn().mockReturnThis(),
            lte: vi.fn().mockReturnThis(),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            then: (resolve: any) => resolve({ data: mockCapacityPurchases, error: null }),
          }
        }
        if (table === 'v_pricing_experiment_metrics') {
          return {
            select: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: mockExperimentRow, error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          gte: vi.fn().mockReturnThis(),
          lte: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          then: (resolve: any) => resolve({ data: [], error: null }),
        }
      }),
    }

    mockCreateAdminClient.mockReturnValue(mockAdmin)

    const stats = await fetchRevenueStats(undefined, undefined, 'NGN')

    expect(stats.totals.capacityBlocksSold).toBe(2)
    expect(stats.totals.capacityGrossKobo).toBe(1_000_000)
    expect(stats.totals.capacityPaystackFeesKobo).toBe(25_000)
    expect(stats.totals.netCapacityRevenueKobo).toBe(975_000)
    expect(stats.totals.netCrenelleRevenueKobo).toBe(975_000)
    expect(stats.taxEstimate.taxablePlatformFeeKobo).toBe(975_000)
    expect(stats.taxEstimate.vatEstimateKobo).toBe(Math.round(975_000 * 0.075))

    expect(stats.pricingExperiment).toEqual({
      v2EventsCount: 18,
      v2EventsOver100Seats: 6,
      v2EventsOver100FreeSeats: 4,
      eventsWithPurchasedCapacity: 3,
      totalBlocksSold: 5,
      totalExtraSeatsSold: 500,
      reviewTargetEvents: 10,
      reviewWindowDays: 90,
    })
  })
})
