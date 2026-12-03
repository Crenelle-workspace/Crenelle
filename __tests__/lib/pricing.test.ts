import { describe, it, expect } from 'vitest'
import {
  CURRENT_PRICING_VERSION,
  DEFAULT_CURRENCY,
  DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
  DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
  DEFAULT_FEE_BEARER,
  DEFAULT_INCLUDED_FREE_SEATS,
  DEFAULT_PLATFORM_FEE_CAP_KOBO,
  DEFAULT_PLATFORM_FEE_PERCENT,
  TRANSITION_PRICING_VERSION,
  calculateExtraSeatBlocksNeeded,
  calculateFreeCapacityCostKobo,
  resolveEventPricing,
} from '@/lib/pricing'

describe('lib/pricing', () => {
  it('exposes canonical pricing defaults', () => {
    expect(CURRENT_PRICING_VERSION).toBe('v2_2026')
    expect(DEFAULT_PLATFORM_FEE_PERCENT).toBe(3)
    expect(DEFAULT_PLATFORM_FEE_CAP_KOBO).toBe(1_000_000)
    expect(DEFAULT_INCLUDED_FREE_SEATS).toBe(100)
    expect(DEFAULT_EXTRA_SEAT_BLOCK_SIZE).toBe(100)
    expect(DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO).toBe(500_000)
    expect(DEFAULT_FEE_BEARER).toBe('buyer')
    expect(DEFAULT_CURRENCY).toBe('NGN')
  })

  describe('calculateExtraSeatBlocksNeeded & calculateFreeCapacityCostKobo', () => {
    const cases: Array<[number, number, number]> = [
      [0, 0, 0],
      [60, 0, 0],
      [100, 0, 0],
      [101, 1, 500_000],
      [150, 1, 500_000],
      [200, 1, 500_000],
      [300, 2, 1_000_000],
      [500, 4, 2_000_000],
      [1000, 9, 4_500_000],
      [5500, 54, 27_000_000],
    ]

    it.each(cases)(
      'calculates %i seats -> %i blocks (%i kobo)',
      (seats, expectedBlocks, expectedKobo) => {
        expect(calculateExtraSeatBlocksNeeded(seats)).toBe(expectedBlocks)
        expect(calculateFreeCapacityCostKobo(seats)).toBe(expectedKobo)
      }
    )

    it('handles mixed event complimentary seat examples cleanly', () => {
      // 300 paid + 70 comp -> 0 capacity charge
      expect(calculateFreeCapacityCostKobo(70)).toBe(0)
      // 300 paid + 140 comp -> 1 x ₦5,000 capacity block
      expect(calculateFreeCapacityCostKobo(140)).toBe(500_000)
    })
  })

  describe('resolveEventPricing', () => {
    it('returns safe defaults when event snapshot is omitted', () => {
      const resolved = resolveEventPricing(null)
      expect(resolved.pricing_version).toBe(TRANSITION_PRICING_VERSION)
      expect(resolved.platform_fee_percent).toBe(3)
      expect(resolved.platform_fee_cap_kobo).toBe(1_000_000)
      expect(resolved.included_free_seats).toBeNull()
      expect(resolved.fee_bearer).toBe('buyer')
      expect(resolved.currency).toBe('NGN')
    })

    it('preserves explicit snapshotted overrides including null cap', () => {
      const resolved = resolveEventPricing({
        pricing_version: 'custom_ent',
        platform_fee_percent: 2.5,
        platform_fee_cap_kobo: null,
        included_free_seats: 250,
        fee_bearer: 'organizer',
        currency: 'NGN',
      })
      expect(resolved.pricing_version).toBe('custom_ent')
      expect(resolved.platform_fee_percent).toBe(2.5)
      expect(resolved.platform_fee_cap_kobo).toBeNull()
      expect(resolved.included_free_seats).toBe(250)
      expect(resolved.fee_bearer).toBe('organizer')
    })
  })
})
