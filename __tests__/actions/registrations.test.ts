/**
 * __tests__/actions/registrations.test.ts
 *
 * Integration tests for the public registration server actions.
 * Supabase clients are fully mocked — no real DB calls are made.
 *
 * Strategy: vi.mock() at file level keeps the mock factory registered.
 * Each test re-assigns the mock return value to control per-test behaviour.
 * No vi.resetModules() is used (it breaks vi.mock registration).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { __resetRateLimitStoreForTests } from '@/lib/rate-limit'

// ── Mock declarations (at file scope) ─────────────────────────────────────

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/email', () => ({
  sendInvitationEmail: vi.fn().mockResolvedValue({ success: true }),
  sendReminderEmailsDirect: vi.fn().mockResolvedValue({ sent: 1, errors: [] }),
}))
vi.mock('@/lib/whatsapp', () => ({
  sendInvitationWhatsApp: vi.fn().mockResolvedValue({ success: true }),
}))

// Import actions AFTER mocks are registered so they pick up mocked modules
import {
  submitRegistration,
  acceptRegistration,
  rejectRegistration,
  promoteFromWaitlist,
  bulkAcceptRegistrations,
  bulkRejectRegistrations,
} from '@/app/actions/registrations'

// ── Helpers ────────────────────────────────────────────────────────────────

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => fd.append(k, v))
  return fd
}

// Use unique emails per test to prevent in-memory rate-limit state from bleeding between tests.
let emailCounter = 0
function uniqueEmail() {
  emailCounter++
  return `test-${emailCounter}-${Date.now()}@x.com`
}

const mockCreateAdminClient = createAdminClient as ReturnType<typeof vi.fn>
const mockCreateClient = createClient as ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.clearAllMocks()
  __resetRateLimitStoreForTests()
})

// ── submitRegistration ─────────────────────────────────────────────────────

describe('submitRegistration', () => {
  it('returns { error } when the event is not found', async () => {
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
      }),
    })

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Test User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Event not found' })
  })

  it('returns { error } for a draft event', async () => {
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'draft', max_registrations: null }
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
        not: vi.fn().mockReturnThis(),
        ilike: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    })

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Test User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Registration is not yet open for this event' })
  })

  it('returns { error } for an ended event', async () => {
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'ended', max_registrations: null }
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
      }),
    })

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Test User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'This event has ended' })
  })

  it('returns { error } for a closed (non-open) event', async () => {
    const mockEvent = { id: 'event-1', event_type: 'closed', status: 'published', max_registrations: null }
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
      }),
    })

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Test User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'This event does not accept public registrations' })
  })

  // ── input validation (finding 9) ─────────────────────────────────────────
  //
  // email format + length caps are enforced BEFORE the email is used as a
  // rate-limit key or reaches the DB. These cases fail fast, so no `from`
  // mock is needed — an unexpected DB call would throw and fail the test.

  it('returns { error } when name and email are empty', async () => {
    const fd = makeFormData({ email: '', full_name: '' })
    const result = await submitRegistration('event-1', fd)
    // name is validated first → its min-length message surfaces
    expect(result).toEqual({ error: 'Name must be at least 2 characters' })
  })

  it('returns { error } for a malformed email address', async () => {
    const fd = makeFormData({ email: 'not-an-email', full_name: 'Valid Name' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Please enter a valid email address' })
  })

  it('returns { error } for a single-character name', async () => {
    const fd = makeFormData({ email: uniqueEmail(), full_name: 'A' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Name must be at least 2 characters' })
  })

  it('returns { error } when the name exceeds 120 characters', async () => {
    const fd = makeFormData({ email: uniqueEmail(), full_name: 'A'.repeat(121) })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Name is too long (max 120 characters)' })
  })

  it('returns { error } when the email exceeds 254 characters', async () => {
    // Syntactically valid local part but over the length cap.
    const longEmail = `${'a'.repeat(250)}@x.com`
    const fd = makeFormData({ email: longEmail, full_name: 'Valid Name' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Email is too long' })
  })

  it('returns { error } when the phone exceeds 30 characters', async () => {
    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Valid Name', phone: '1'.repeat(31) })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Phone number is too long' })
  })

  it('normalises email to lowercase before it reaches the DB', async () => {
    let insertedEmail: unknown = 'UNSET'
    mockCreateAdminClient.mockReturnValue(
      mockClientWithTier(null, (payload) => {
        insertedEmail = payload.email
      }),
    )

    const fd = makeFormData({ email: 'MixedCase@X.COM', full_name: 'Case User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ success: true, waitlisted: false })
    expect(insertedEmail).toBe('mixedcase@x.com')
  })

  it('returns { error } on duplicate insert (code 23505)', async () => {
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'published', max_registrations: null }
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'email_unsubscribes') {
          return {
            select: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            not: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }
        }
        // attendees insert — duplicate error
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          not: vi.fn().mockReturnThis(),
          count: 0,
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: { message: 'duplicate', code: '23505' } }),
            }),
          }),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const fd = makeFormData({ email: 'dup@x.com', full_name: 'Dup User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'You have already registered for this event with this email' })
  })

  // ── ticket-tier validation (paid-for-free / tier IDOR guard) ──────────────

  /**
   * Build an admin-client mock for the "open, published, no-cap" happy path
   * where the only variable is what the ticket_tiers lookup returns.
   * `tier` is the row returned by the ticket_tiers .maybeSingle().
   * `onInsert` lets a test assert on the payload passed to attendees.insert().
   */
  function mockClientWithTier(
    tier: { id: string; price: number; is_public: boolean; deleted_at: string | null } | null,
    onInsert?: (payload: Record<string, unknown>) => void,
  ) {
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'published', max_registrations: null }
    return {
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'email_unsubscribes') {
          return {
            select: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            not: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }
        }
        if (table === 'ticket_tiers') {
          // Supports both the single-tier lookup (.maybeSingle()) and the
          // "list this event's tiers" query, which is awaited directly.
          const chain = {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: tier, error: null }),
            then: (resolve: (v: unknown) => unknown) => resolve({ data: tier ? [tier] : [], error: null }),
          }
          return chain
        }
        // attendees
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          not: vi.fn().mockReturnThis(),
          count: 0,
          insert: vi.fn((payload: Record<string, unknown>) => {
            onInsert?.(payload)
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'att-new' }, error: null }),
              }),
            }
          }),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    }
  }

  it('rejects a PAID tier submitted through the (free) registration path', async () => {
    mockCreateAdminClient.mockReturnValue(
      mockClientWithTier({ id: 'tier-paid', price: 500000, is_public: true, deleted_at: null }),
    )

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Freeloader', ticket_tier_id: 'tier-paid' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({
      error: 'This ticket tier requires payment. Please complete checkout to register.',
    })
  })

  it('rejects registration when ticket_tier_id is omitted on an event with a paid public tier', async () => {
    mockCreateAdminClient.mockReturnValue(
      mockClientWithTier({ id: 'tier-paid', price: 500000, is_public: true, deleted_at: null }),
    )

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Omitted Tier Freeloader' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({
      error: 'Please select a ticket tier to register for this event.',
    })
  })

  it('allows joining the waitlist without ticket_tier_id when a paid event is at max_registrations capacity', async () => {
    let insertedPayload: Record<string, unknown> | null = null
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'published', max_registrations: 10 }
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'email_unsubscribes') {
          return {
            select: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            not: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }
        }
        if (table === 'ticket_tiers') {
          const paidTier = { id: 'tier-paid', price: 500000, is_public: true, deleted_at: null }
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: paidTier, error: null }),
            then: (resolve: (v: unknown) => unknown) => resolve({ data: [paidTier], error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          not: vi.fn().mockResolvedValue({ count: 10, error: null }),
          insert: vi.fn((payload: Record<string, unknown>) => {
            insertedPayload = payload
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'att-waitlist' }, error: null }),
              }),
            }
          }),
        }
      }),
    })

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Waitlist Guest' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toMatchObject({ success: true, waitlisted: true, waitlistReason: 'registration_cap' })
    expect(insertedPayload).toMatchObject({
      registration_status: 'waitlist',
      waitlist_reason: 'registration_cap',
      ticket_tier_id: null,
    })
  })

  it('allows registration without a tier when the event only has free tiers', async () => {
    mockCreateAdminClient.mockReturnValue(
      mockClientWithTier({ id: 'tier-free', price: 0, is_public: true, deleted_at: null }),
    )

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Free Visitor' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ success: true, waitlisted: false })
  })

  it('refuses a 100% coupon registration when the coupon was exhausted concurrently', async () => {
    const deleteEq = vi.fn().mockResolvedValue({ error: null })
    const base = mockClientWithTier({ id: 'tier-paid', price: 500000, is_public: true, deleted_at: null })
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        const t = base.from(table) as Record<string, unknown>
        if (table === 'attendees') t.delete = vi.fn(() => ({ eq: deleteEq }))
        return t
      }),
      rpc: vi.fn((fn: string) => {
        if (fn === 'validate_and_apply_coupon') {
          return Promise.resolve({
            data: { valid: true, coupon_id: 'coupon-1', discount_kobo: 500000, final_price_kobo: 0 },
            error: null,
          })
        }
        // increment_coupon_usage: no slot left
        return Promise.resolve({ data: false, error: null })
      }),
    })

    const fd = makeFormData({
      email: uniqueEmail(),
      full_name: 'Late Coupon User',
      ticket_tier_id: 'tier-paid',
      coupon_code: 'FREE100',
    })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({
      error: 'This coupon has reached its usage limit. Please try another code or complete payment.',
    })
    expect(deleteEq).toHaveBeenCalledWith('id', 'att-new')
  })

  it('rejects a tier id that does not belong to the event (IDOR)', async () => {
    // Query is scoped by .eq('event_id', eventId) so a foreign tier returns null.
    mockCreateAdminClient.mockReturnValue(mockClientWithTier(null))

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'IDOR User', ticket_tier_id: 'tier-other-event' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Selected ticket tier is not available' })
  })

  it('rejects a private or soft-deleted tier', async () => {
    mockCreateAdminClient.mockReturnValue(
      mockClientWithTier({ id: 'tier-hidden', price: 0, is_public: false, deleted_at: null }),
    )

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Sneaky User', ticket_tier_id: 'tier-hidden' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ error: 'Selected ticket tier is not available' })
  })

  it('accepts a valid free tier and persists its id', async () => {
    let insertedTierId: unknown = 'UNSET'
    mockCreateAdminClient.mockReturnValue(
      mockClientWithTier({ id: 'tier-free', price: 0, is_public: true, deleted_at: null }, (payload) => {
        insertedTierId = payload.ticket_tier_id
      }),
    )

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Valid User', ticket_tier_id: 'tier-free' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ success: true, waitlisted: false })
    expect(insertedTierId).toBe('tier-free')
  })

  it('returns { error } for unsubscribed/suppressed emails', async () => {
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'published', max_registrations: null }
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'email_unsubscribes') {
          return {
            select: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            not: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'unsub-1' }, error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          not: vi.fn().mockReturnThis(),
          count: 0,
        }
      }),
    })

    const fd = makeFormData({ email: 'unsub@x.com', full_name: 'Unsub User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({
      error: 'This email address has unsubscribed or experienced delivery issues. Please contact support or the organizer to resubscribe.',
    })
  })
})

// ── acceptRegistration ─────────────────────────────────────────────────────

describe('acceptRegistration', () => {
  it('returns { error: "Already accepted" } for already-accepted attendees', async () => {
    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { id: 'att-1', registration_status: 'accepted', email: 'a@x.com', name: 'A', phone: null, ticket_tier_id: null },
              error: null,
            }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await acceptRegistration('att-1', 'event-1')
    expect(result).toEqual({ error: 'Already accepted' })
  })

  it('returns { error } when attendee is not found', async () => {
    mockCreateClient.mockResolvedValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
      })),
    })

    const result = await acceptRegistration('missing-att', 'event-1')
    expect(result).toEqual({ error: 'Registrant not found' })
  })
})

// ── rejectRegistration ─────────────────────────────────────────────────────

describe('rejectRegistration', () => {
  it('returns { success } on successful rejection', async () => {
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { registration_status: 'pending' }, error: null }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                neq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          }
        }
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { max_registrations: null }, error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await rejectRegistration('att-1', 'event-1')
    expect(result).toEqual({ success: true })
  })

  it('returns { error } when DB update fails', async () => {
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { registration_status: 'pending' }, error: null }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                neq: vi.fn().mockResolvedValue({ error: { message: 'DB error' } }),
              }),
            }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await rejectRegistration('att-1', 'event-1')
    expect(result).toEqual({ error: 'DB error' })
  })
  it('returns { error } when trying to reject an attendee who is already accepted', async () => {
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { registration_status: 'accepted' }, error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await rejectRegistration('att-1', 'event-1')
    expect(result).toEqual({ error: 'Cannot reject an attendee who has already been accepted' })
  })
})

describe('promoteFromWaitlist', () => {
  it('returns { error } when event is at capacity', async () => {
    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { max_registrations: 10 }, error: null }),
          }
        }
        // attendees count query — returns count=10 meaning at cap
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          not: vi.fn().mockReturnThis(),
          count: 10,
        }
      }),
    })

    const result = await promoteFromWaitlist('att-1', 'event-1')
    expect(result).toEqual({ error: expect.stringContaining('No capacity') })
  })
})

// ── Auto-approval & Bulk Actions ──────────────────────────────────────────

describe('submitRegistration with auto-approval', () => {
  it('automatically approves attendee and creates invitation when auto_approve_registrations is true', async () => {
    const mockEvent = { id: 'event-1', event_type: 'open', status: 'published', max_registrations: null, auto_approve_registrations: true }
    const mockAttendee = { id: 'att-100', name: 'Auto User', email: 'auto@x.com', registration_status: 'accepted' }
    const mockInvitation = { id: 'inv-100' }

    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'email_unsubscribes') {
          return {
            select: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            not: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }
        }
        if (table === 'attendees') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockAttendee, error: null }),
              }),
            }),
          }
        }
        if (table === 'invitations') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockInvitation, error: null }),
              }),
            }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const fd = makeFormData({ email: uniqueEmail(), full_name: 'Auto User' })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({ success: true, waitlisted: false, autoApproved: true })
  })
})

describe('bulkAcceptRegistrations', () => {
  it('returns error when no registrations selected', async () => {
    const result = await bulkAcceptRegistrations([], 'event-1')
    expect(result).toEqual({ error: 'No registrations selected' })
  })

  it('accepts multiple pending registrations successfully', async () => {
    const mockEvent = { name: 'Tech Conf', date: '2026-10-10', venue: 'Hall', max_registrations: null }
    const mockAttendees = [
      { id: 'att-1', name: 'Alice', email: 'alice@x.com', phone: null, ticket_tier_id: null },
      { id: 'att-2', name: 'Bob', email: 'bob@x.com', phone: null, ticket_tier_id: null },
    ]

    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'attendees') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            neq: vi.fn().mockResolvedValue({ data: mockAttendees, error: null }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          }
        }
        if (table === 'invitations') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'inv-bulk' }, error: null }),
              }),
            }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await bulkAcceptRegistrations(['att-1', 'att-2'], 'event-1')
    expect(result).toEqual({ success: true, count: 2, warning: undefined })
  })
})

describe('bulkRejectRegistrations', () => {
  it('returns error when no registrations selected', async () => {
    const result = await bulkRejectRegistrations([], 'event-1')
    expect(result).toEqual({ error: 'No registrations selected' })
  })

  it('rejects multiple registrations successfully', async () => {
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    select: vi.fn().mockResolvedValue({ data: [{ id: 'att-1' }, { id: 'att-2' }], error: null }),
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { max_registrations: null }, error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await bulkRejectRegistrations(['att-1', 'att-2'], 'event-1')
    expect(result).toEqual({ success: true, count: 2 })
  })

  it('returns error when all selected attendees are already accepted', async () => {
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    select: vi.fn().mockResolvedValue({ data: [], error: null }),
                  }),
                }),
              }),
            }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }
      }),
    })

    const result = await bulkRejectRegistrations(['att-accepted-1'], 'event-1')
    expect(result).toEqual({ error: 'Selected registrants have already been accepted and cannot be rejected' })
  })
})

describe('Wave B free-seat allowance & waitlist_reason isolation', () => {
  it('parks 100%-coupon / auto-approved registrant in waitlist with waitlist_reason=free_seat_allowance when seat allowance is exhausted', async () => {
    const updatePayloads: Array<Record<string, unknown>> = []
    const mockEvent = {
      id: 'event-1',
      event_type: 'open',
      status: 'published',
      max_registrations: null,
      auto_approve_registrations: true,
    }

    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn((fn: string) => {
        if (fn === 'validate_and_apply_coupon') {
          return Promise.resolve({
            data: { valid: true, coupon_id: 'cpn-free', discount_kobo: 500_000, final_price_kobo: 0 },
            error: null,
          })
        }
        if (fn === 'increment_coupon_usage') {
          return Promise.resolve({ data: true, error: null })
        }
        return Promise.resolve({ data: null, error: null })
      }),
      from: vi.fn((table: string) => {
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockEvent, error: null }),
          }
        }
        if (table === 'email_unsubscribes') {
          return {
            select: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            not: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }
        }
        if (table === 'ticket_tiers') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'tier-paid', price: 500_000, is_public: true, deleted_at: null },
              error: null,
            }),
          }
        }
        if (table === 'attendees') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'att-coupon-101', registration_status: 'accepted' },
                  error: null,
                }),
              }),
            }),
            update: vi.fn((payload: Record<string, unknown>) => {
              updatePayloads.push(payload)
              return { eq: vi.fn().mockResolvedValue({ error: null }) }
            }),
          }
        }
        if (table === 'invitations') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: null,
                  error: { message: 'free_seat_allowance_exceeded' },
                }),
              }),
            }),
          }
        }
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() }
      }),
    })

    const fd = makeFormData({
      email: uniqueEmail(),
      full_name: 'Coupon Seat 101',
      ticket_tier_id: 'tier-paid',
      coupon_code: 'VIP100',
    })
    const result = await submitRegistration('event-1', fd)
    expect(result).toEqual({
      success: true,
      waitlisted: true,
      waitlistReason: 'free_seat_allowance',
    })
    expect(updatePayloads).toContainEqual({
      registration_status: 'waitlist',
      waitlist_reason: 'free_seat_allowance',
    })
  })

  it('reverts registration_status and returns FREE_SEAT_ALLOWANCE_EXCEEDED when acceptRegistration hits seat limit', async () => {
    const updateCalls: Array<Record<string, unknown>> = []
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({
        data: {
          event_id: 'event-1',
          pricing_version: 'v2_2026',
          total_access_seats: 100,
          paid_access_seats: 0,
          free_access_seats: 100,
          included_free_seats: 100,
          purchased_free_seats: 0,
          total_free_allowance: 100,
          remaining_free_seats: 0,
          is_unlimited: false,
          block_size: 100,
          block_price_kobo: 500_000,
          currency: 'NGN',
        },
        error: null,
      }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: {
                id: 'att-pending-1',
                name: 'Pending Guest',
                email: 'p@x.com',
                phone: null,
                registration_status: 'pending',
                waitlist_reason: null,
                ticket_tier_id: null,
              },
              error: null,
            }),
            update: vi.fn((payload: Record<string, unknown>) => {
              updateCalls.push(payload)
              return { eq: vi.fn().mockResolvedValue({ error: null }) }
            }),
          }
        }
        if (table === 'invitations') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: null,
                  error: { message: 'free_seat_allowance_exceeded' },
                }),
              }),
            }),
          }
        }
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() }
      }),
    })

    const result = await acceptRegistration('att-pending-1', 'event-1')
    expect(result).toMatchObject({
      code: 'FREE_SEAT_ALLOWANCE_EXCEEDED',
      requiredSeats: 1,
      remainingFreeSeats: 0,
      blocksNeeded: 1,
    })
    // First update sets 'accepted', second reverts to 'pending'
    expect(updateCalls[1]).toEqual({
      registration_status: 'pending',
      waitlist_reason: null,
    })
  })

  it('skips free_seat_allowance waitlisted rows during rejectRegistration auto-promotion', async () => {
    const promotedIds: string[] = []
    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'attendees') {
          return {
            select: vi.fn((cols?: string) => {
              if (cols === 'id, waitlist_reason') {
                return {
                  eq: vi.fn().mockReturnThis(),
                  order: vi.fn().mockReturnThis(),
                  limit: vi.fn().mockResolvedValue({
                    data: [
                      { id: 'att-seat-blocked', waitlist_reason: 'free_seat_allowance' },
                      { id: 'att-cap-overflow', waitlist_reason: 'registration_cap' },
                    ],
                    error: null,
                  }),
                }
              }
              return {
                eq: vi.fn().mockReturnThis(),
                single: vi.fn().mockResolvedValue({ data: { registration_status: 'pending' }, error: null }),
              }
            }),
            update: vi.fn((payload: Record<string, unknown>) => ({
              eq: vi.fn((col: string, val: string) => {
                if (payload.registration_status === 'pending' && col === 'id') {
                  promotedIds.push(val)
                  return Promise.resolve({ error: null })
                }
                return { neq: vi.fn().mockResolvedValue({ error: null }) }
              }),
            })),
          }
        }
        if (table === 'events') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { max_registrations: 50 }, error: null }),
          }
        }
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() }
      }),
    })

    const result = await rejectRegistration('att-to-reject', 'event-1')
    expect(result).toEqual({ success: true })
    // Must skip att-seat-blocked and promote att-cap-overflow!
    expect(promotedIds).toEqual(['att-cap-overflow'])
  })
})



