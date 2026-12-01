import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockRequireAdminApi = vi.fn()
const mockLogAdminAction = vi.fn()
const mockEventMaybeSingle = vi.fn()
const mockEventUpdateSingle = vi.fn()
const mockScannerDeactivateSelect = vi.fn()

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
      if (table === 'events') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: mockEventMaybeSingle,
          update: vi.fn(() => ({
            eq: vi.fn(() => ({
              select: vi.fn(() => ({
                single: mockEventUpdateSingle,
              })),
            })),
          })),
        }
      }
      if (table === 'scanner_links') {
        return {
          update: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                select: mockScannerDeactivateSelect,
              })),
            })),
          })),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
      }
    }),
  })),
}))

import { PATCH } from '@/app/api/admin/events/[id]/route'

describe('PATCH /api/admin/events/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireAdminApi.mockResolvedValue({
      user: { id: 'admin-1', email: 'admin@crenelle.org' },
      errorResponse: null,
    })
    mockLogAdminAction.mockResolvedValue(undefined)
    mockEventMaybeSingle.mockResolvedValue({
      data: {
        id: 'evt-1',
        name: 'Founders Dinner',
        status: 'published',
        purchased_free_seats: 100,
        included_free_seats: 100,
        feature_entitlement: 'core',
        platform_fee_percent: 3,
        platform_fee_cap_kobo: 1000000,
      },
      error: null,
    })
  })

  it('updates event status with reason and records audit log', async () => {
    mockEventUpdateSingle.mockResolvedValueOnce({
      data: { id: 'evt-1', status: 'ended' },
      error: null,
    })

    const req = new NextRequest('http://localhost/api/admin/events/evt-1', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'update_status',
        status: 'ended',
        reason: 'Event concluded early per organizer',
      }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'evt-1' }) })
    expect(res.status).toBe(200)
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'event.update_status',
        targetId: 'evt-1',
        targetLabel: 'Founders Dinner',
      })
    )
  })

  it('adjusts capacity seats and entitlement via admin client', async () => {
    mockEventUpdateSingle.mockResolvedValueOnce({
      data: {
        id: 'evt-1',
        purchased_free_seats: 350,
        included_free_seats: null,
        feature_entitlement: 'enterprise',
        platform_fee_percent: 3,
        platform_fee_cap_kobo: 1000000,
      },
      error: null,
    })

    const req = new NextRequest('http://localhost/api/admin/events/evt-1', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'adjust_capacity',
        addPurchasedSeats: 250,
        includedFreeSeats: null,
        featureEntitlement: 'enterprise',
        reason: 'VIP partner sponsorship grant',
      }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'evt-1' }) })
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.event.purchased_free_seats).toBe(350)
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'event.adjust_capacity' })
    )
  })

  it('deactivates all active scanner links on lockdown_scanners', async () => {
    mockScannerDeactivateSelect.mockResolvedValueOnce({
      data: [{ id: 's1' }, { id: 's2' }, { id: 's3' }],
      error: null,
    })

    const req = new NextRequest('http://localhost/api/admin/events/evt-1', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'lockdown_scanners',
        reason: 'Leaked scanner token reported',
      }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'evt-1' }) })
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.deactivatedCount).toBe(3)
    expect(mockLogAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'event.lockdown_scanners',
        metadata: { deactivatedCount: 3 },
      })
    )
  })
})
