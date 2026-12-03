import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest'
import { NextRequest } from 'next/server'

const mockRequireAdminApi = vi.fn()
const mockLogAdminAction = vi.fn()
const mockGetUserById = vi.fn()
const mockUpdateUserById = vi.fn()
const mockGenerateLink = vi.fn()
const mockUpdateSubaccount = vi.fn()
const mockUpsertSelectSingle = vi.fn()
const mockMaybeSingle = vi.fn()

vi.mock('@/lib/admin', async () => {
  const actual = await vi.importActual<typeof import('@/lib/admin')>('@/lib/admin')
  return {
    ...actual,
    requireAdminApi: () => mockRequireAdminApi(),
    logAdminAction: (...args: unknown[]) => mockLogAdminAction(...args),
  }
})

vi.mock('@/lib/paystack', () => ({
  updateSubaccount: (...args: unknown[]) => mockUpdateSubaccount(...args),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => ({
    rpc: vi.fn(),
    auth: {
      admin: {
        getUserById: (...args: unknown[]) => mockGetUserById(...args),
        updateUserById: (...args: unknown[]) => mockUpdateUserById(...args),
        generateLink: (...args: unknown[]) => mockGenerateLink(...args),
      },
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: mockMaybeSingle,
      upsert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: mockUpsertSelectSingle,
        })),
      })),
    })),
  })),
}))

import { PATCH } from '@/app/api/admin/users/[id]/route'

describe('PATCH /api/admin/users/[id]', () => {
  const origAdminEmails = process.env.ADMIN_EMAILS

  beforeEach(() => {
    vi.clearAllMocks()
    process.env.ADMIN_EMAILS = 'admin@crenelle.org,other-admin@crenelle.org'
    mockRequireAdminApi.mockResolvedValue({
      user: { id: 'admin-1', email: 'admin@crenelle.org' },
      errorResponse: null,
    })
    mockLogAdminAction.mockResolvedValue(undefined)
  })

  afterAll(() => {
    process.env.ADMIN_EMAILS = origAdminEmails
  })

  it('rejects unauthenticated or non-admin requests', async () => {
    const { NextResponse } = await import('next/server')
    mockRequireAdminApi.mockResolvedValueOnce({
      user: null,
      errorResponse: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    })

    const req = new NextRequest('http://localhost/api/admin/users/user-1', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'confirm_email' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'user-1' }) })
    expect(res.status).toBe(403)
  })

  it('blocks self-suspension and banning another allowlisted admin', async () => {
    mockGetUserById.mockResolvedValueOnce({
      data: { user: { id: 'admin-1', email: 'admin@crenelle.org' } },
      error: null,
    })

    const selfReq = new NextRequest('http://localhost/api/admin/users/admin-1', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'suspend', reason: 'Testing self ban' }),
    })
    const selfRes = await PATCH(selfReq, { params: Promise.resolve({ id: 'admin-1' }) })
    expect(selfRes.status).toBe(400)

    mockGetUserById.mockResolvedValueOnce({
      data: { user: { id: 'admin-2', email: 'other-admin@crenelle.org' } },
      error: null,
    })

    const otherReq = new NextRequest('http://localhost/api/admin/users/admin-2', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'suspend', reason: 'Testing admin ban' }),
    })
    const otherRes = await PATCH(otherReq, { params: Promise.resolve({ id: 'admin-2' }) })
    expect(otherRes.status).toBe(400)
  })

  it('suspends a regular user and awaits audit log', async () => {
    mockGetUserById.mockResolvedValueOnce({
      data: { user: { id: 'user-99', email: 'bad@example.com' } },
      error: null,
    })
    mockUpdateUserById.mockResolvedValueOnce({
      data: { user: { id: 'user-99', banned_until: '2126-01-01T00:00:00Z' } },
      error: null,
    })

    const req = new NextRequest('http://localhost/api/admin/users/user-99', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'suspend', reason: 'Fraudulent ticketing' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'user-99' }) })
    expect(res.status).toBe(200)
    expect(mockUpdateUserById).toHaveBeenCalledWith('user-99', { ban_duration: '876000h' })
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'user.suspend',
        targetId: 'user-99',
        reason: 'Fraudulent ticketing',
      })
    )
  })

  it('confirms email for unconfirmed users', async () => {
    mockGetUserById.mockResolvedValueOnce({
      data: { user: { id: 'user-5', email: 'pending@example.com' } },
      error: null,
    })
    mockUpdateUserById.mockResolvedValueOnce({ data: { user: {} }, error: null })

    const req = new NextRequest('http://localhost/api/admin/users/user-5', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'confirm_email' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'user-5' }) })
    expect(res.status).toBe(200)
    expect(mockUpdateUserById).toHaveBeenCalledWith('user-5', { email_confirm: true })
  })

  it('updates organizer fee override and syncs Paystack subaccount when requested', async () => {
    mockGetUserById.mockResolvedValueOnce({
      data: { user: { id: 'org-1', email: 'org@example.com' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        platform_fee_percent: 3,
        custom_fee_override: false,
        is_verified: true,
        paystack_subaccount_code: 'ACCT_123',
      },
      error: null,
    })
    mockUpsertSelectSingle.mockResolvedValueOnce({
      data: {
        organizer_id: 'org-1',
        platform_fee_percent: 2,
        custom_fee_override: true,
        is_verified: true,
        paystack_subaccount_code: 'ACCT_123',
      },
      error: null,
    })
    mockUpdateSubaccount.mockResolvedValueOnce({ data: {}, error: null })

    const req = new NextRequest('http://localhost/api/admin/users/org-1', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'update_payment_settings',
        platformFeePercent: 2,
        customFeeOverride: true,
        isVerified: true,
        syncPaystack: true,
        reason: 'Enterprise 2% volume agreement',
      }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'org-1' }) })
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.paystackSynced).toBe(true)
    expect(mockUpdateSubaccount).toHaveBeenCalledWith('ACCT_123', { percentage_charge: 2 })
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'organizer.update_payment_settings',
        targetId: 'org-1',
      })
    )
  })
})
