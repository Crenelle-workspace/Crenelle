/**
 * __tests__/lib/paystack-breakdown.test.ts
 *
 * Tests for Paystack fee calculations and Crenelle payment breakdown math:
 * - calculatePaystackFee
 * - calculatePaymentBreakdown (3% default, ₦10,000 Crenelle cap, 3-pass gross-up + ₦10 rounding)
 * - feeBearer: 'buyer' vs 'organizer'
 * - formatKoboAsNGN
 */
import { describe, it, expect } from 'vitest'
import { calculatePaystackFee, calculatePaymentBreakdown, formatKoboAsNGN } from '@/lib/paystack'

describe('calculatePaystackFee', () => {
  it('returns 0 for non-positive amounts', () => {
    expect(calculatePaystackFee(0)).toBe(0)
    expect(calculatePaystackFee(-100)).toBe(0)
  })

  it('calculates 1.5% without NGN 100 flat fee for amounts under NGN 2,500 (250,000 kobo)', () => {
    expect(calculatePaystackFee(200000)).toBe(3000)
  })

  it('calculates 1.5% + NGN 100 flat fee for amounts >= NGN 2,500 (250,000 kobo)', () => {
    expect(calculatePaystackFee(1000000)).toBe(25000)
  })

  it('caps total Paystack fee at NGN 2,000 (200,000 kobo)', () => {
    expect(calculatePaystackFee(50000000)).toBe(200000)
  })
})

describe('calculatePaymentBreakdown (3% default + ₦10,000 cap)', () => {
  it('returns 0 values for free tickets (0 kobo)', () => {
    const breakdown = calculatePaymentBreakdown(0)
    expect(breakdown.ticketFeeKobo).toBe(0)
    expect(breakdown.effectiveTicketValueKobo).toBe(0)
    expect(breakdown.totalAmountKobo).toBe(0)
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(0)
    expect(breakdown.crenelleChargeKobo).toBe(0)
    expect(breakdown.paystackFeeKobo).toBe(0)
    expect(breakdown.netCrenelleRevenueKobo).toBe(0)
    expect(breakdown.organiserPayoutKobo).toBe(0)
    expect(breakdown.platformFeePercent).toBe(3)
    expect(breakdown.isPlatformFeeCapped).toBe(false)
  })

  it('matches strategy PDF benchmark for ₦2,000 ticket (under ₦2,500 threshold)', () => {
    const breakdown = calculatePaymentBreakdown(200_000)
    expect(breakdown.totalAmountKobo).toBe(210_000) // ₦2,100
    expect(breakdown.organiserPayoutKobo).toBe(200_000)
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(10_000)
    expect(breakdown.paystackFeeKobo).toBe(3_150) // 1.5% of 210,000
    expect(breakdown.netCrenelleRevenueKobo).toBe(6_850) // ~₦68.50
    expect(breakdown.isPlatformFeeCapped).toBe(false)
  })

  it('matches strategy PDF benchmark for ₦5,000 ticket', () => {
    const breakdown = calculatePaymentBreakdown(500_000)
    expect(breakdown.totalAmountKobo).toBe(535_000) // ₦5,350
    expect(breakdown.organiserPayoutKobo).toBe(500_000)
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(35_000)
    expect(breakdown.paystackFeeKobo).toBe(18_025)
    expect(breakdown.netCrenelleRevenueKobo).toBe(16_975) // ~₦169.75
  })

  it('matches strategy PDF benchmark for ₦10,000 ticket', () => {
    const breakdown = calculatePaymentBreakdown(1_000_000)
    expect(breakdown.totalAmountKobo).toBe(1_058_000) // ₦10,580
    expect(breakdown.organiserPayoutKobo).toBe(1_000_000)
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(58_000)
    expect(breakdown.paystackFeeKobo).toBe(25_870)
    expect(breakdown.netCrenelleRevenueKobo).toBe(32_130) // ~₦321.30
  })

  it('matches strategy PDF benchmark for ₦150,000 ticket (Paystack capped at ₦2,000)', () => {
    const breakdown = calculatePaymentBreakdown(15_000_000)
    expect(breakdown.totalAmountKobo).toBe(15_671_000) // ₦156,710
    expect(breakdown.organiserPayoutKobo).toBe(15_000_000)
    expect(breakdown.paystackFeeKobo).toBe(200_000)
    expect(breakdown.netCrenelleRevenueKobo).toBe(471_000) // ₦4,710
    expect(breakdown.isPlatformFeeCapped).toBe(false)
  })

  it('caps Crenelle portion at ₦10,000 per checkout while keeping Paystack ₦2,000 separate (₦500,000 ticket)', () => {
    const breakdown = calculatePaymentBreakdown(50_000_000)
    expect(breakdown.organiserPayoutKobo).toBe(50_000_000) // ₦500,000
    expect(breakdown.totalAmountKobo).toBe(51_200_000) // ₦512,000
    expect(breakdown.paystackFeeKobo).toBe(200_000) // ₦2,000
    expect(breakdown.netCrenelleRevenueKobo).toBe(1_000_000) // ₦10,000 cap
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(1_200_000) // ₦12,000 total uplift
    expect(breakdown.isPlatformFeeCapped).toBe(true)
  })

  it('supports explicit uncapped override (platformFeeCapKobo: null) and custom %', () => {
    const breakdown = calculatePaymentBreakdown(50_000_000, 5, 0, {
      platformFeeCapKobo: null,
    })
    expect(breakdown.isPlatformFeeCapped).toBe(false)
    expect(breakdown.netCrenelleRevenueKobo).toBeGreaterThan(1_000_000)
  })

  it('calculates breakdown with 50% coupon discount (₦5,000 ticket -> ₦2,500 effective)', () => {
    const breakdown = calculatePaymentBreakdown(500_000, 3, 250_000)
    expect(breakdown.ticketFeeKobo).toBe(500_000)
    expect(breakdown.discountKobo).toBe(250_000)
    expect(breakdown.effectiveTicketValueKobo).toBe(250_000)
    expect(breakdown.organiserPayoutKobo).toBe(250_000)
    expect(breakdown.totalAmountKobo).toBeGreaterThan(250_000)
  })

  it('handles 100% coupon discount (effective price 0)', () => {
    const breakdown = calculatePaymentBreakdown(1_000_000, 3, 1_000_000)
    expect(breakdown.totalAmountKobo).toBe(0)
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(0)
    expect(breakdown.netCrenelleRevenueKobo).toBe(0)
    expect(breakdown.organiserPayoutKobo).toBe(0)
  })

  it('clamps discount exceeding ticket price', () => {
    const breakdown = calculatePaymentBreakdown(500_000, 3, 800_000)
    expect(breakdown.totalAmountKobo).toBe(0)
    expect(breakdown.organiserPayoutKobo).toBe(0)
  })

  it('supports feeBearer = organizer mode with ₦10,000 cap', () => {
    const breakdown = calculatePaymentBreakdown(50_000_000, 3, 0, {
      feeBearer: 'organizer',
    })
    expect(breakdown.totalAmountKobo).toBe(50_000_000)
    expect(breakdown.grossCheckoutSurchargeKobo).toBe(0)
    expect(breakdown.netCrenelleRevenueKobo).toBe(1_000_000) // capped at ₦10,000
    expect(breakdown.paystackFeeKobo).toBe(200_000)
    expect(breakdown.organiserPayoutKobo).toBe(48_800_000)
    expect(breakdown.isPlatformFeeCapped).toBe(true)
  })
})

describe('formatKoboAsNGN', () => {
  it('formats kobo to NGN currency string correctly', () => {
    expect(formatKoboAsNGN(1_000_000)).toContain('10,000')
    expect(formatKoboAsNGN(50_000)).toContain('500')
  })
})
