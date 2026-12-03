import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockRequireAdminApi = vi.fn()
const mockLogAdminAction = vi.fn()
const mockUpsert = vi.fn()
const mockAuditLimit = vi.fn()

vi.mock('@/lib/admin', async () => {
  const actual = await vi.importActual<typeof import('@/lib/admin')>('@/lib/admin')
  return {
    ...actual,
    requireAdminApi: () => mockRequireAdminApi(),
    logAdminAction: (...args: unknown[]) => mockLogAdminAction(...args),
  }
})

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => ({
    rpc: vi.fn(),
    from: vi.fn((table: string) => {
      if (table === 'platform_tax_settings' || table === 'platform_pricing_settings') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: { value_text: '2026-01-01T00:00:00Z' } }),
            })),
            then: (resolve: (v: unknown) => void) => resolve({ data: [], error: null }),
          })),
          upsert: mockUpsert,
        }
      }
      if (table === 'admin_audit_logs') {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          ilike: vi.fn().mockReturnThis(),
          or: vi.fn().mockReturnThis(),
          limit: mockAuditLimit,
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
      }
    }),
  })),
}))

import { PATCH as patchSettings } from '@/app/api/admin/settings/route'
import { GET as getAudit } from '@/app/api/admin/audit/route'

describe('Admin Settings & Audit Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireAdminApi.mockResolvedValue({
      user: { id: 'admin-1', email: 'admin@crenelle.org' },
      errorResponse: null,
    })
    mockLogAdminAction.mockResolvedValue(undefined)
    mockUpsert.mockResolvedValue({ error: null })
  })

  it('rejects out-of-range tax rates and accepts valid tax config updates', async () => {
    const badReq = new NextRequest('http://localhost/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        section: 'tax',
        vatPercent: 99,
        whtPercent: 5,
        whtThresholdNaira: 10000,
        reason: 'Invalid VAT test',
      }),
    })
    const badRes = await patchSettings(badReq)
    expect(badRes.status).toBe(400)

    const goodReq = new NextRequest('http://localhost/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        section: 'tax',
        vatPercent: 7.5,
        whtPercent: 5,
        whtThresholdNaira: 10000,
        reason: 'Annual statutory verification',
      }),
    })
    const goodRes = await patchSettings(goodReq)
    expect(goodRes.status).toBe(200)
    expect(mockUpsert).toHaveBeenCalled()
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'settings.update_tax' })
    )
  })

  it('updates platform pricing effective date and logs audit trail', async () => {
    const req = new NextRequest('http://localhost/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        section: 'pricing',
        freeSeatLimitEffectiveAt: '2026-12-01T00:00:00.000Z',
        reason: 'Extend notice window',
      }),
    })
    const res = await patchSettings(req)
    expect(res.status).toBe(200)
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'settings.update_pricing' })
    )
  })

  it('exports audit logs as CSV with formula-injection neutralization', async () => {
    mockAuditLimit.mockResolvedValueOnce({
      data: [
        {
          created_at: '2026-11-28T10:00:00Z',
          admin_email: 'admin@crenelle.org',
          action: 'user.suspend',
          target_type: 'user',
          target_id: 'u-1',
          target_label: 'test@example.com',
          reason: '=CMD("calc")',
          ip_address: '127.0.0.1',
          metadata: { ok: true },
        },
      ],
      error: null,
    })

    const req = new NextRequest('http://localhost/api/admin/audit?format=csv')
    const res = await getAudit(req)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/csv')
    const body = await res.text()
    expect(body).toContain("'=CMD")
  })
})
