import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue({ allowed: true }),
}))
vi.mock('@/lib/paystack', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/paystack')>()
  return {
    ...actual,
    initializeTransaction: vi.fn(),
    generatePaystackReference: vi.fn(() => 'CRN-EVENT123-1700000000-ABCD'),
  }
})
vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}))

import { createAdminClient } from '@/lib/supabase/admin'
import { initializeTransaction } from '@/lib/paystack'
import * as Sentry from '@sentry/nextjs'
import { POST } from '@/app/api/payments/initialize/route'

const mockCreateAdminClient = createAdminClient as ReturnType<typeof vi.fn>
const mockInitTxn = initializeTransaction as ReturnType<typeof vi.fn>

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/payments/initialize', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('POST /api/payments/initialize', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks checkout with 422 when organizer lacks a verified Paystack subaccount', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const from = vi.fn((table: string) => {
      if (table === 'events') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: {
              id: 'event-1',
              organizer_id: 'org-1',
              name: 'Paid Summit',
              event_type: 'open',
              status: 'published',
              max_registrations: null,
              registration_slug: 'paid-summit',
              registration_questions: [],
              pricing_version: 'v2_transition',
              platform_fee_percent: 3,
              platform_fee_cap_kobo: 1_000_000,
              fee_bearer: 'buyer',
              currency: 'NGN',
            },
            error: null,
          }),
        }
      }
      if (table === 'ticket_tiers') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: { id: 'tier-1', name: 'VIP', price: 1_000_000, currency: 'NGN', capacity: null },
            error: null,
          }),
        }
      }
      if (table === 'organizer_payment_settings') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { paystack_subaccount_code: null, is_verified: false },
            error: null,
          }),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }
    })

    mockCreateAdminClient.mockReturnValue({ from, rpc })

    const res = await POST(
      makeRequest({
        event_id: 'event-1',
        ticket_tier_id: 'tier-1',
        payer_email: 'buyer@example.com',
        payer_name: 'Buyer One',
      })
    )

    expect(res.status).toBe(422)
    expect(mockInitTxn).not.toHaveBeenCalled()
    expect(Sentry.captureMessage).toHaveBeenCalled()
  })

  it('uses event pricing snapshot (3%, ₦10k cap) and persists separated accounting fields', async () => {
    const paymentInsert = vi.fn().mockResolvedValue({ error: null })
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const from = vi.fn((table: string) => {
      if (table === 'events') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: {
              id: 'event-1',
              organizer_id: 'org-1',
              name: 'VIP Gala',
              event_type: 'open',
              status: 'published',
              max_registrations: null,
              registration_slug: 'vip-gala',
              registration_questions: [],
              pricing_version: 'v2_transition',
              platform_fee_percent: 3,
              platform_fee_cap_kobo: 1_000_000,
              fee_bearer: 'buyer',
              currency: 'NGN',
            },
            error: null,
          }),
        }
      }
      if (table === 'ticket_tiers') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: { id: 'tier-1', name: 'VVIP', price: 50_000_000, currency: 'NGN', capacity: null },
            error: null,
          }),
        }
      }
      if (table === 'organizer_payment_settings') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              paystack_subaccount_code: 'ACCT_test123',
              platform_fee_percent: 5, // stale setting must NOT override event snapshot
              is_verified: true,
            },
            error: null,
          }),
        }
      }
      if (table === 'attendees') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: 'att-1' }, error: null }),
            }),
          }),
        }
      }
      if (table === 'payments') {
        return { insert: paymentInsert }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }
    })

    mockCreateAdminClient.mockReturnValue({ from, rpc })
    mockInitTxn.mockResolvedValue({
      data: { authorization_url: 'https://checkout.paystack.com/xyz', access_code: 'ac', reference: 'CRN-EVENT123-1700000000-ABCD' },
      error: null,
    })

    const res = await POST(
      makeRequest({
        event_id: 'event-1',
        ticket_tier_id: 'tier-1',
        payer_email: 'vip@example.com',
        payer_name: 'VIP Buyer',
      })
    )

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.amount_kobo).toBe(51_200_000) // ₦500k + ₦10k Crenelle cap + ₦2k Paystack cap

    expect(paymentInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        amount_kobo: 51_200_000,
        ticket_value_kobo: 50_000_000,
        gross_checkout_surcharge_kobo: 1_200_000,
        platform_fee_kobo: 1_200_000,
        estimated_paystack_fee_kobo: 200_000,
        net_crenelle_revenue_kobo: 1_000_000,
        organiser_amount_kobo: 50_000_000,
        fee_bearer: 'buyer',
        pricing_version: 'v2_transition',
      })
    )

    expect(mockInitTxn).toHaveBeenCalledWith(
      expect.objectContaining({
        subaccount: 'ACCT_test123',
        bearer: 'account',
        transaction_charge: 1_200_000,
      })
    )
  })
})
