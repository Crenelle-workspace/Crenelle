import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))
vi.mock('@/lib/team-access', () => ({
  getEventAccess: vi.fn(),
}))
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue({ allowed: true }),
}))
vi.mock('@/lib/paystack', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/paystack')>()
  return {
    ...actual,
    initializeTransaction: vi.fn(),
    verifyTransaction: vi.fn(),
    verifyPaystackSignature: vi.fn(),
  }
})
vi.mock('@/lib/email', () => ({
  sendInvitationEmail: vi.fn().mockResolvedValue({ success: true }),
}))
vi.mock('@/lib/whatsapp', () => ({
  sendInvitationWhatsApp: vi.fn().mockResolvedValue({ success: true }),
}))

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getEventAccess } from '@/lib/team-access'
import {
  initializeTransaction,
  verifyTransaction,
  verifyPaystackSignature,
} from '@/lib/paystack'
import { sendInvitationEmail } from '@/lib/email'
import { POST as initCapacityPost } from '@/app/api/events/[id]/capacity/initialize/route'
import { GET as verifyCapacityGet } from '@/app/api/events/[id]/capacity/verify/route'
import { POST as webhookPost } from '@/app/api/webhooks/paystack/route'

const mockCreateClient = createClient as ReturnType<typeof vi.fn>
const mockCreateAdminClient = createAdminClient as ReturnType<typeof vi.fn>
const mockGetEventAccess = getEventAccess as ReturnType<typeof vi.fn>
const mockInitTxn = initializeTransaction as ReturnType<typeof vi.fn>
const mockVerifyTxn = verifyTransaction as ReturnType<typeof vi.fn>
const mockVerifySig = verifyPaystackSignature as ReturnType<typeof vi.fn>
const mockSendEmail = sendInvitationEmail as ReturnType<typeof vi.fn>

describe('Capacity Block Purchase API & Webhook Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('POST /api/events/[id]/capacity/initialize', () => {
    it('blocks non-managers (403)', async () => {
      mockCreateClient.mockResolvedValue({
        rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'usr-1', email: 'viewer@x.com' } },
          }),
        },
      })
      mockGetEventAccess.mockResolvedValue({ canManageGuests: false, role: 'viewer' })

      const req = new NextRequest('http://localhost:3000/api/events/evt-1/capacity/initialize', {
        method: 'POST',
        body: JSON.stringify({ blocks: 1 }),
      })
      const res = await initCapacityPost(req, { params: Promise.resolve({ id: 'evt-1' }) })
      expect(res.status).toBe(403)
    })

    it('rejects grandfathered unlimited events (400)', async () => {
      mockCreateClient.mockResolvedValue({
        rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'org-1', email: 'org@x.com' } },
          }),
        },
      })
      mockGetEventAccess.mockResolvedValue({ canManageGuests: true, role: 'owner' })
      mockCreateAdminClient.mockReturnValue({
        rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: {
              id: 'evt-legacy',
              organizer_id: 'org-1',
              name: 'Legacy Event',
              status: 'published',
              pricing_version: 'legacy_v1',
              included_free_seats: null,
              additional_seat_block_size: 100,
              additional_seat_block_price_kobo: 500_000,
              currency: 'NGN',
            },
            error: null,
          }),
        })),
      })

      const req = new NextRequest('http://localhost:3000/api/events/evt-legacy/capacity/initialize', {
        method: 'POST',
        body: JSON.stringify({ blocks: 2 }),
      })
      const res = await initCapacityPost(req, { params: Promise.resolve({ id: 'evt-legacy' }) })
      expect(res.status).toBe(400)
      const json = await res.json()
      expect(json.error).toContain('unlimited grandfathered')
    })

    it('initializes a 100% platform Paystack checkout (no subaccount split) for valid blocks', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let insertedRow: any = null
      mockCreateClient.mockResolvedValue({
        rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'org-1', email: 'org@x.com' } },
          }),
        },
      })
      mockGetEventAccess.mockResolvedValue({ canManageGuests: true, role: 'owner' })
      mockCreateAdminClient.mockReturnValue({
        rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
        from: vi.fn((table: string) => {
          if (table === 'events') {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              single: vi.fn().mockResolvedValue({
                data: {
                  id: 'evt-1',
                  organizer_id: 'org-1',
                  name: 'Lagos Summit',
                  status: 'published',
                  pricing_version: 'v2_2026',
                  included_free_seats: 100,
                  additional_seat_block_size: 100,
                  additional_seat_block_price_kobo: 500_000,
                  currency: 'NGN',
                },
                error: null,
              }),
            }
          }
          if (table === 'event_capacity_purchases') {
            return {
              insert: vi.fn((payload: unknown) => {
                insertedRow = payload
                return Promise.resolve({ error: null })
              }),
            }
          }
          return { select: vi.fn().mockReturnThis() }
        }),
      })
      mockInitTxn.mockResolvedValue({
        data: { authorization_url: 'https://checkout.paystack.com/cap123', access_code: 'cap123', reference: 'ref' },
        error: null,
      })

      const req = new NextRequest('http://localhost:3000/api/events/evt-1/capacity/initialize', {
        method: 'POST',
        body: JSON.stringify({ blocks: 3 }),
      })
      const res = await initCapacityPost(req, { params: Promise.resolve({ id: 'evt-1' }) })
      expect(res.status).toBe(200)
      const json = await res.json()

      expect(json.amount_kobo).toBe(1_500_000) // 3 * ₦5,000
      expect(json.seats_added).toBe(300)
      expect(json.reference).toMatch(/^CRN-CAP-/)
      expect(insertedRow.blocks_purchased).toBe(3)
      expect(insertedRow.seats_added).toBe(300)
      expect(insertedRow.amount_kobo).toBe(1_500_000)

      // Must NOT pass subaccount so 100% settles into Crenelle platform account
      const initArg = mockInitTxn.mock.calls[0][0]
      expect(initArg.subaccount).toBeUndefined()
      expect(initArg.amount).toBe(1_500_000)
    })
  })

  describe('GET /api/events/[id]/capacity/verify', () => {
    it('verifies transaction via RPC and redirects with capacity=success&seats=200', async () => {
      const rpcMock = vi.fn().mockResolvedValue({
        data: { outcome: 'credited', seats_added: 200 },
        error: null,
      })
      mockCreateAdminClient.mockReturnValue({
        rpc: rpcMock,
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { status: 'pending', event_id: 'evt-1', seats_added: 200 },
            error: null,
          }),
        })),
      })
      mockVerifyTxn.mockResolvedValue({
        data: {
          id: 999001,
          status: 'success',
          amount: 1_000_000,
          fees: 25_000,
          channel: 'card',
          paid_at: '2026-11-28T12:00:00Z',
        },
        error: null,
      })

      const req = new NextRequest(
        'http://localhost:3000/api/events/evt-1/capacity/verify?reference=CRN-CAP-EVT1-123-ABCD'
      )
      const res = await verifyCapacityGet(req, { params: Promise.resolve({ id: 'evt-1' }) })

      expect(rpcMock).toHaveBeenCalledWith('process_capacity_purchase_success', {
        p_reference: 'CRN-CAP-EVT1-123-ABCD',
        p_paystack_transaction_id: 999001,
        p_channel: 'card',
        p_paid_at: '2026-11-28T12:00:00Z',
        p_amount_kobo: 1_000_000,
        p_paystack_fee_kobo: 25_000,
      })
      expect(res.headers.get('location')).toBe(
        'http://localhost:3000/events/evt-1?capacity=success&seats=200'
      )
    })
  })

  describe('POST /api/webhooks/paystack for CRN-CAP- references', () => {
    it('routes charge.success and refund.processed to capacity RPCs without sending attendee emails', async () => {
      mockVerifySig.mockReturnValue(true)
      const rpcMock = vi.fn().mockResolvedValue({
        data: { outcome: 'credited', seats_added: 100 },
        error: null,
      })
      mockCreateAdminClient.mockReturnValue({
        rpc: rpcMock,
        from: vi.fn(() => ({
          insert: vi.fn().mockResolvedValue({ error: null }),
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
        })),
      })

      const successPayload = {
        event: 'charge.success',
        data: {
          id: 777111,
          reference: 'CRN-CAP-12345678-1700000-CAFE',
          amount: 500_000,
          fees: 17_500,
          channel: 'bank_transfer',
          paid_at: '2026-11-28T13:00:00Z',
        },
      }
      const req1 = new NextRequest('http://localhost:3000/api/webhooks/paystack', {
        method: 'POST',
        headers: { 'x-paystack-signature': 'valid-sig' },
        body: JSON.stringify(successPayload),
      })
      const res1 = await webhookPost(req1)
      expect(res1.status).toBe(200)
      expect(rpcMock).toHaveBeenCalledWith('process_capacity_purchase_success', {
        p_reference: 'CRN-CAP-12345678-1700000-CAFE',
        p_paystack_transaction_id: 777111,
        p_channel: 'bank_transfer',
        p_paid_at: '2026-11-28T13:00:00Z',
        p_amount_kobo: 500_000,
        p_paystack_fee_kobo: 17_500,
      })
      expect(mockSendEmail).not.toHaveBeenCalled()

      // Refund webhook
      rpcMock.mockResolvedValueOnce({ data: { outcome: 'refunded' }, error: null })
      const refundPayload = {
        event: 'refund.processed',
        data: {
          reference: 'CRN-CAP-12345678-1700000-CAFE',
        },
      }
      const req2 = new NextRequest('http://localhost:3000/api/webhooks/paystack', {
        method: 'POST',
        headers: { 'x-paystack-signature': 'valid-sig' },
        body: JSON.stringify(refundPayload),
      })
      const res2 = await webhookPost(req2)
      expect(res2.status).toBe(200)
      expect(rpcMock).toHaveBeenCalledWith('process_capacity_purchase_refund', {
        p_reference: 'CRN-CAP-12345678-1700000-CAFE',
      })
    })
  })
})
