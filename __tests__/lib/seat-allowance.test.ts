import { describe, it, expect, vi } from 'vitest'
import {
  FREE_SEAT_ALLOWANCE_ERROR_CODE,
  isFreeSeatAllowanceError,
  generateCapacityPurchaseReference,
  isCapacityPurchaseReference,
  calculateAdditionalBlocksToBuy,
  buildAllowanceExceededError,
  fetchEventSeatUsage,
} from '@/lib/seat-allowance'

describe('lib/seat-allowance', () => {
  it('detects free_seat_allowance_exceeded errors case-insensitively', () => {
    expect(isFreeSeatAllowanceError('free_seat_allowance_exceeded')).toBe(true)
    expect(isFreeSeatAllowanceError('ERROR: FREE_SEAT_ALLOWANCE_EXCEEDED in trigger')).toBe(true)
    expect(isFreeSeatAllowanceError('tier_capacity_exceeded')).toBe(false)
    expect(isFreeSeatAllowanceError(null)).toBe(false)
  })

  it('generates and identifies CRN-CAP- capacity purchase references', () => {
    const ref = generateCapacityPurchaseReference('123e4567-e89b-12d3-a456-426614174000')
    expect(ref).toMatch(/^CRN-CAP-123E4567-\d+-[0-9A-F]{4}$/)
    expect(isCapacityPurchaseReference(ref)).toBe(true)
    expect(isCapacityPurchaseReference('CRN-123E4567-1700000000-ABCD')).toBe(false)
    expect(isCapacityPurchaseReference(undefined)).toBe(false)
  })

  it('calculates exact additional 100-seat blocks needed', () => {
    expect(calculateAdditionalBlocksToBuy(5, 10, 100)).toBe(0)
    expect(calculateAdditionalBlocksToBuy(1, 0, 100)).toBe(1)
    expect(calculateAdditionalBlocksToBuy(100, 0, 100)).toBe(1)
    expect(calculateAdditionalBlocksToBuy(101, 0, 100)).toBe(2)
    expect(calculateAdditionalBlocksToBuy(250, 20, 100)).toBe(3) // deficit = 230 -> 3 blocks
  })

  it('builds structured SeatAllowanceExceededDetails payloads for UI auto-prompting', () => {
    const atZero = buildAllowanceExceededError(4, {
      remaining_free_seats: 0,
      block_size: 100,
      block_price_kobo: 500_000,
    })
    expect(atZero.code).toBe(FREE_SEAT_ALLOWANCE_ERROR_CODE)
    expect(atZero.blocksNeeded).toBe(1)
    expect(atZero.error).toContain('₦5,000')
    expect(atZero.error).toContain('Add 100 guest spaces')

    const partial = buildAllowanceExceededError(140, {
      remaining_free_seats: 15,
      block_size: 100,
      block_price_kobo: 500_000,
    })
    expect(partial.blocksNeeded).toBe(2)
    expect(partial.error).toContain('Only 15 free seats remaining')
    expect(partial.error).toContain('₦10,000')
  })

  it('normalizes get_event_seat_usage RPC output and handles missing/unlimited values gracefully', async () => {
    const mockClient = {
      rpc: vi.fn().mockResolvedValue({
        data: {
          event_id: 'evt-1',
          pricing_version: 'v2_2026',
          total_access_seats: 120,
          paid_access_seats: 35,
          free_access_seats: 85,
          included_free_seats: 100,
          purchased_free_seats: 100,
          total_free_allowance: 200,
          remaining_free_seats: 115,
          is_unlimited: false,
          block_size: 100,
          block_price_kobo: 500_000,
          currency: 'NGN',
        },
        error: null,
      }),
    }

    const usage = await fetchEventSeatUsage(mockClient, 'evt-1')
    expect(mockClient.rpc).toHaveBeenCalledWith('get_event_seat_usage', { p_event_id: 'evt-1' })
    expect(usage).toEqual({
      event_id: 'evt-1',
      pricing_version: 'v2_2026',
      total_access_seats: 120,
      paid_access_seats: 35,
      free_access_seats: 85,
      included_free_seats: 100,
      purchased_free_seats: 100,
      total_free_allowance: 200,
      remaining_free_seats: 115,
      is_unlimited: false,
      block_size: 100,
      block_price_kobo: 500_000,
      currency: 'NGN',
    })

    // Returns null safely if client has no rpc method or returns error
    expect(await fetchEventSeatUsage({}, 'evt-1')).toBeNull()
  })
})
