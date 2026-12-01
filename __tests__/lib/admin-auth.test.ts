import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest'

const mockGetUser = vi.fn()
const mockInsert = vi.fn()
const mockFrom = vi.fn(() => ({ insert: mockInsert }))

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
    rpc: vi.fn(),
  })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => ({
    from: mockFrom,
    rpc: vi.fn(),
  })),
}))

vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}))

import {
  adminAllowlist,
  isAdminEmail,
  requireAdminApi,
  logAdminAction,
  extractRequestIp,
} from '@/lib/admin'

describe('lib/admin', () => {
  const origAdminEmails = process.env.ADMIN_EMAILS

  beforeEach(() => {
    vi.clearAllMocks()
    process.env.ADMIN_EMAILS = 'Boss@Crenelle.org, ops@crenelle.org '
  })

  afterAll(() => {
    process.env.ADMIN_EMAILS = origAdminEmails
  })

  it('normalizes ADMIN_EMAILS allowlist and checks membership case-insensitively', () => {
    expect(adminAllowlist()).toEqual(['boss@crenelle.org', 'ops@crenelle.org'])
    expect(isAdminEmail('BOSS@crenelle.org')).toBe(true)
    expect(isAdminEmail('user@example.com')).toBe(false)
    expect(isAdminEmail(null)).toBe(false)
  })

  it('requireAdminApi returns 401 when unauthenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } })
    const res = await requireAdminApi()
    expect(res.user).toBeNull()
    expect(res.errorResponse?.status).toBe(401)
  })

  it('requireAdminApi returns 403 when authenticated user is not on allowlist', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'u-1', email: 'organizer@example.com' } },
    })
    const res = await requireAdminApi()
    expect(res.user).toBeNull()
    expect(res.errorResponse?.status).toBe(403)
  })

  it('requireAdminApi returns user when authenticated admin', async () => {
    const adminUser = { id: 'admin-1', email: 'ops@crenelle.org' }
    mockGetUser.mockResolvedValue({ data: { user: adminUser } })
    const res = await requireAdminApi()
    expect(res.errorResponse).toBeNull()
    expect(res.user).toEqual(adminUser)
  })

  it('extractRequestIp pulls first hop from x-forwarded-for', () => {
    const req = new Request('https://crenelle.org/api/admin/test', {
      headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' },
    })
    expect(extractRequestIp(req)).toBe('203.0.113.10')
  })

  it('logAdminAction awaits insert into admin_audit_logs and handles DB error gracefully', async () => {
    mockInsert.mockResolvedValueOnce({ error: null })
    const req = new Request('https://crenelle.org/api/admin/users/u-2', {
      headers: { 'x-real-ip': '198.51.100.7' },
    })

    await logAdminAction({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      adminUser: { id: 'admin-1', email: 'ops@crenelle.org' } as any,
      action: 'user.suspend',
      targetType: 'user',
      targetId: 'u-2',
      targetLabel: 'target@example.com',
      reason: 'Abuse report',
      metadata: { ban_duration: '876000h' },
      request: req,
    })

    expect(mockFrom).toHaveBeenCalledWith('admin_audit_logs')
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        admin_user_id: 'admin-1',
        admin_email: 'ops@crenelle.org',
        action: 'user.suspend',
        target_type: 'user',
        target_id: 'u-2',
        ip_address: '198.51.100.7',
      })
    )

    // Graceful failure if table missing
    mockInsert.mockResolvedValueOnce({ error: { message: 'relation does not exist' } })
    await expect(
      logAdminAction({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        adminUser: { id: 'admin-1', email: 'ops@crenelle.org' } as any,
        action: 'user.unsuspend',
        targetType: 'user',
      })
    ).resolves.toBeUndefined()
  })
})
