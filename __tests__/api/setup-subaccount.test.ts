import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue({ allowed: true }),
}))
vi.mock('@/lib/paystack', () => ({
  resolveAccountNumber: vi.fn(),
  createSubaccount: vi.fn(),
  updateSubaccount: vi.fn(),
}))
vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}))

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createSubaccount, updateSubaccount } from '@/lib/paystack'
import { POST } from '@/app/api/payments/setup-subaccount/route'

const mockCreateClient = createClient as ReturnType<typeof vi.fn>
const mockCreateAdminClient = createAdminClient as ReturnType<typeof vi.fn>
const mockCreateSubaccount = createSubaccount as ReturnType<typeof vi.fn>
const mockUpdateSubaccount = updateSubaccount as ReturnType<typeof vi.fn>

function makeReq(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/payments/setup-subaccount', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('POST /api/payments/setup-subaccount — custom_fee_override preservation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'org-1', email: 'org@example.com' } },
          error: null,
        }),
      },
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    })
  })

  it('defaults standard organisers to 3% when creating a subaccount', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        upsert: upsertMock,
      })),
    })
    mockCreateSubaccount.mockResolvedValue({
      data: { subaccount_code: 'ACCT_new', business_name: 'Acme Events' },
      error: null,
    })

    const res = await POST(
      makeReq({
        action: 'connect',
        account_number: '0123456789',
        bank_code: '058',
        bank_name: 'GTBank',
        business_name: 'Acme Events',
      })
    )

    expect(res.status).toBe(200)
    expect(mockCreateSubaccount).toHaveBeenCalledWith(
      expect.objectContaining({ percentage_charge: 3 })
    )
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        platform_fee_percent: 3,
        custom_fee_override: false,
      }),
      { onConflict: 'organizer_id' }
    )
  })

  it('preserves negotiated custom_fee_override rate on bank reconnect', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            paystack_subaccount_code: 'ACCT_ent',
            platform_fee_percent: 1.5,
            custom_fee_override: true,
          },
          error: null,
        }),
        upsert: upsertMock,
      })),
    })
    mockUpdateSubaccount.mockResolvedValue({
      data: { subaccount_code: 'ACCT_ent', business_name: 'Enterprise Org', percentage_charge: 1.5 },
      error: null,
    })

    const res = await POST(
      makeReq({
        action: 'connect',
        account_number: '9876543210',
        bank_code: '044',
        bank_name: 'Access Bank',
        business_name: 'Enterprise Org',
      })
    )

    expect(res.status).toBe(200)
    expect(mockUpdateSubaccount).toHaveBeenCalledWith(
      'ACCT_ent',
      expect.objectContaining({ percentage_charge: 1.5 })
    )
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        platform_fee_percent: 1.5,
        custom_fee_override: true,
      }),
      { onConflict: 'organizer_id' }
    )
  })
})
