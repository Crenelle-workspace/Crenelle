/**
 * lib/pricing.ts
 *
 * Authoritative Crenelle pricing configuration and pure calculation helpers.
 * Safe for both server and client bundles (no Node built-ins).
 */

export type FeeBearer = 'buyer' | 'organizer'
export type FeatureEntitlement = 'core' | 'pro_event_pack' | 'enterprise'

export const CURRENT_PRICING_VERSION = 'v2_2026'
export const TRANSITION_PRICING_VERSION = 'v2_transition'
export const LEGACY_PRICING_VERSION = 'legacy_grandfathered'

export const DEFAULT_PLATFORM_FEE_PERCENT = 3
export const DEFAULT_PLATFORM_FEE_CAP_KOBO = 1_000_000 // ₦10,000
export const DEFAULT_INCLUDED_FREE_SEATS = 100
export const DEFAULT_EXTRA_SEAT_BLOCK_SIZE = 100
export const DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO = 500_000 // ₦5,000
export const DEFAULT_FEE_BEARER: FeeBearer = 'buyer'
export const DEFAULT_FEATURE_ENTITLEMENT: FeatureEntitlement = 'core'
export const DEFAULT_CURRENCY = 'NGN' as const
export const SUPPORTED_PAID_CURRENCIES = ['NGN'] as const

export const PRO_EVENT_PACK_PRICE_KOBO = 2_000_000 // ₦20,000 per event (planned)
export const PRO_EVENT_PACK_FEATURES = [
  'White-label registration pages and QR passes',
  'Removal of Crenelle branding',
  'Organiser logo and custom brand colours throughout',
  'Custom event domain',
  'Verified custom email sending domain',
  'Scheduled & segmented email campaigns',
  'Extended audit & reporting retention',
  'Priority event-day support & automation integrations',
] as const

export interface EventPricingSnapshot {
  pricing_version: string
  platform_fee_percent: number
  platform_fee_cap_kobo: number | null
  included_free_seats: number | null
  purchased_free_seats: number
  additional_seat_block_size: number
  additional_seat_block_price_kobo: number
  feature_entitlement: FeatureEntitlement
  fee_bearer: FeeBearer
  currency: string
}

/**
 * Calculate how many additional 100-seat capacity blocks are required
 * for a given number of confirmed zero-value/free access seats.
 */
export function calculateExtraSeatBlocksNeeded(
  totalFreeSeats: number,
  includedSeats: number = DEFAULT_INCLUDED_FREE_SEATS,
  blockSize: number = DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
): number {
  if (!Number.isFinite(totalFreeSeats) || totalFreeSeats <= includedSeats) {
    return 0
  }
  const safeBlockSize = blockSize > 0 ? blockSize : DEFAULT_EXTRA_SEAT_BLOCK_SIZE
  return Math.max(0, Math.ceil((totalFreeSeats - includedSeats) / safeBlockSize))
}

/**
 * Calculate the total capacity block cost in kobo for confirmed free seats.
 * First 100 confirmed seats are free; each additional 100-seat block costs ₦5,000.
 */
export function calculateFreeCapacityCostKobo(
  totalFreeSeats: number,
  options?: {
    includedSeats?: number
    blockSize?: number
    blockPriceKobo?: number
  },
): number {
  const includedSeats = options?.includedSeats ?? DEFAULT_INCLUDED_FREE_SEATS
  const blockSize = options?.blockSize ?? DEFAULT_EXTRA_SEAT_BLOCK_SIZE
  const blockPriceKobo = options?.blockPriceKobo ?? DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO
  const blocks = calculateExtraSeatBlocksNeeded(totalFreeSeats, includedSeats, blockSize)
  return blocks * Math.max(0, blockPriceKobo)
}

/**
 * Normalize an event's snapshotted pricing columns with safe authoritative defaults.
 */
export function resolveEventPricing(
  event?: Partial<EventPricingSnapshot> | null,
): EventPricingSnapshot {
  const rawPercent = event?.platform_fee_percent
  const platformFeePercent =
    typeof rawPercent === 'number' && Number.isFinite(rawPercent) && rawPercent >= 0
      ? rawPercent
      : DEFAULT_PLATFORM_FEE_PERCENT

  const platformFeeCapKobo =
    event?.platform_fee_cap_kobo === undefined
      ? DEFAULT_PLATFORM_FEE_CAP_KOBO
      : event.platform_fee_cap_kobo

  const includedFreeSeats =
    event?.included_free_seats === undefined ? null : event.included_free_seats

  const feeBearer: FeeBearer =
    event?.fee_bearer === 'organizer' ? 'organizer' : DEFAULT_FEE_BEARER

  const featureEntitlement: FeatureEntitlement =
    event?.feature_entitlement === 'pro_event_pack' || event?.feature_entitlement === 'enterprise'
      ? event.feature_entitlement
      : DEFAULT_FEATURE_ENTITLEMENT

  return {
    pricing_version: event?.pricing_version || TRANSITION_PRICING_VERSION,
    platform_fee_percent: platformFeePercent,
    platform_fee_cap_kobo: platformFeeCapKobo,
    included_free_seats: includedFreeSeats,
    purchased_free_seats:
      typeof event?.purchased_free_seats === 'number' && event.purchased_free_seats >= 0
        ? event.purchased_free_seats
        : 0,
    additional_seat_block_size:
      typeof event?.additional_seat_block_size === 'number' && event.additional_seat_block_size > 0
        ? event.additional_seat_block_size
        : DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
    additional_seat_block_price_kobo:
      typeof event?.additional_seat_block_price_kobo === 'number' &&
      event.additional_seat_block_price_kobo >= 0
        ? event.additional_seat_block_price_kobo
        : DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
    feature_entitlement: featureEntitlement,
    fee_bearer: feeBearer,
    currency: event?.currency || DEFAULT_CURRENCY,
  }
}
