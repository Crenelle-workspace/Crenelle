/**
 * lib/seat-allowance.ts
 *
 * Centralised access-seat usage types, error matchers, and server helpers.
 *
 * Access Seat Definition:
 *   - Counted: SUM(party_size) on invitations where status NOT IN ('cancelled', 'expired')
 *   - Paid seats: payment_status = 'paid' AND amount_paid_kobo > 0 (do NOT consume free-seat allowance)
 *   - Free/zero-value seats: all other active/pending/checked_in invitations (including 100%-coupon passes)
 */

import {
  DEFAULT_CURRENCY,
  DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
  DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
} from './pricing'

export const FREE_SEAT_ALLOWANCE_ERROR_CODE = 'FREE_SEAT_ALLOWANCE_EXCEEDED' as const

export interface EventSeatUsage {
  event_id: string
  pricing_version: string
  total_access_seats: number
  paid_access_seats: number
  free_access_seats: number
  included_free_seats: number | null
  purchased_free_seats: number
  total_free_allowance: number | null
  remaining_free_seats: number | null
  is_unlimited: boolean
  block_size: number
  block_price_kobo: number
  currency: string
}

export interface SeatAllowanceExceededDetails {
  error: string
  code: typeof FREE_SEAT_ALLOWANCE_ERROR_CODE
  requiredSeats: number
  remainingFreeSeats: number
  blocksNeeded: number
  blockSize: number
  blockPriceKobo: number
  success?: undefined
  warning?: undefined
  count?: undefined
}

export function isFreeSeatAllowanceError(message?: string | null): boolean {
  if (!message) return false
  return message.toLowerCase().includes('free_seat_allowance_exceeded')
}

/**
 * Generate a unique Paystack reference for capacity block purchases.
 * Prefix `CRN-CAP-` routes webhooks and verification separately from attendee tickets.
 */
export function generateCapacityPurchaseReference(eventId: string): string {
  const eventSlice = eventId.replace(/-/g, '').slice(0, 8).toUpperCase()
  const timestamp = Date.now()
  const bytes = new Uint8Array(2)
  globalThis.crypto.getRandomValues(bytes)
  const random = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
  return `CRN-CAP-${eventSlice}-${timestamp}-${random}`
}

export function isCapacityPurchaseReference(reference?: string | null): boolean {
  return Boolean(reference && reference.startsWith('CRN-CAP-'))
}

/**
 * Compute how many additional capacity blocks are needed when `requestedSeats`
 * exceeds `remainingFreeSeats`.
 */
export function calculateAdditionalBlocksToBuy(
  requestedSeats: number,
  remainingFreeSeats: number,
  blockSize: number = DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
): number {
  const deficit = Math.max(0, requestedSeats - Math.max(0, remainingFreeSeats))
  if (deficit === 0) return 0
  const safeBlockSize = blockSize > 0 ? blockSize : DEFAULT_EXTRA_SEAT_BLOCK_SIZE
  return Math.max(1, Math.ceil(deficit / safeBlockSize))
}

export function buildAllowanceExceededError(
  requestedSeats: number,
  usage?: Partial<EventSeatUsage> | null,
): SeatAllowanceExceededDetails {
  const remaining = Math.max(0, usage?.remaining_free_seats ?? 0)
  const blockSize = usage?.block_size ?? DEFAULT_EXTRA_SEAT_BLOCK_SIZE
  const blockPriceKobo = usage?.block_price_kobo ?? DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO
  const blocksNeeded = calculateAdditionalBlocksToBuy(requestedSeats, remaining, blockSize)
  const costNgn = Math.ceil((blocksNeeded * blockPriceKobo) / 100).toLocaleString('en-NG')

  return {
    error:
      remaining === 0
        ? `Free seat allowance reached. Add ${blocksNeeded * blockSize} guest spaces (₦${costNgn}) to issue ${requestedSeats} more pass${requestedSeats === 1 ? '' : 'es'}.`
        : `Only ${remaining} free seat${remaining === 1 ? '' : 's'} remaining, but ${requestedSeats} requested. Add ${blocksNeeded * blockSize} guest spaces (₦${costNgn}) to continue.`,
    code: FREE_SEAT_ALLOWANCE_ERROR_CODE,
    requiredSeats: requestedSeats,
    remainingFreeSeats: remaining,
    blocksNeeded,
    blockSize,
    blockPriceKobo,
  }
}

/**
 * Fetch central seat usage via the `get_event_seat_usage` RPC.
 * Returns null if the RPC is unavailable or returns null (e.g. in unit-test mocks
 * that haven't stubbed seat usage, allowing DB triggers to remain the hard guard).
 */
export async function fetchEventSeatUsage(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: { rpc?: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: any }> },
  eventId: string,
): Promise<EventSeatUsage | null> {
  if (typeof supabase.rpc !== 'function') return null
  const { data, error } = await supabase.rpc('get_event_seat_usage', {
    p_event_id: eventId,
  })
  if (error || !data || typeof data !== 'object') return null

  return {
    event_id: String(data.event_id ?? eventId),
    pricing_version: String(data.pricing_version ?? 'v2_2026'),
    total_access_seats: Number(data.total_access_seats ?? 0),
    paid_access_seats: Number(data.paid_access_seats ?? 0),
    free_access_seats: Number(data.free_access_seats ?? 0),
    included_free_seats:
      data.included_free_seats === null || data.included_free_seats === undefined
        ? null
        : Number(data.included_free_seats),
    purchased_free_seats: Number(data.purchased_free_seats ?? 0),
    total_free_allowance:
      data.total_free_allowance === null || data.total_free_allowance === undefined
        ? null
        : Number(data.total_free_allowance),
    remaining_free_seats:
      data.remaining_free_seats === null || data.remaining_free_seats === undefined
        ? null
        : Number(data.remaining_free_seats),
    is_unlimited: Boolean(data.is_unlimited),
    block_size: Number(data.block_size ?? DEFAULT_EXTRA_SEAT_BLOCK_SIZE),
    block_price_kobo: Number(data.block_price_kobo ?? DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO),
    currency: String(data.currency ?? DEFAULT_CURRENCY),
  }
}
