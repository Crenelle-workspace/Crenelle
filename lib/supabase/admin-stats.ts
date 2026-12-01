import { createAdminClient } from './admin'
import { listAllAuthUsers } from '@/lib/admin'

// ── Types ──────────────────────────────────────────────────────

export interface LiveEventSummary {
  id: string
  name: string
  date: string
  venue: string
  registration_slug: string | null
}

export interface RecentAuditLogSummary {
  id: string
  admin_email: string
  action: string
  target_type: string
  target_label: string | null
  reason: string | null
  created_at: string
}

export interface AdminStats {
  totalEvents: number
  eventsToday: number
  activeEvents: number
  checkInsToday: number
  checkInsAllTime: number
  errorCount: number
  errorsToday: number
  criticalErrors: number
  signupsToday: number
  signupsThisWeek: number
  totalUsers: number
  openDisputes: number
  settlementDiscrepancies: number
  stuckPendingPayments: number
  failedWebhooks: number
  bouncedEmails24h: number
  verifiedSubaccounts: number
  totalCapacityBlocksSold: number
  liveEventsList: LiveEventSummary[]
  recentAuditLogs: RecentAuditLogSummary[]
  fetchedAt: string // ISO timestamp of when the server computed this
}

// ── Helpers ────────────────────────────────────────────────────

function todayUTCStart(): string {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d.toISOString()
}

function weekUTCStart(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - 7)
  d.setUTCHours(0, 0, 0, 0)
  return d.toISOString()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function safeCount(query: PromiseLike<{ count: number | null; error: any }>): Promise<number> {
  try {
    const { count, error } = await query
    if (error) console.error('[admin-stats] count error:', error)
    return count ?? 0
  } catch (err) {
    console.error('[admin-stats] count exception:', err)
    return 0
  }
}

// ── Main fetcher ───────────────────────────────────────────────

/**
 * Fetches all admin dashboard aggregate counts and operational queue counters.
 * Uses the service-role admin client — bypasses RLS.
 */
export async function fetchAdminStats(): Promise<AdminStats> {
  const admin = createAdminClient()
  const todayStart = todayUTCStart()
  const weekStart = weekUTCStart()
  const pendingCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const [
    totalEvents,
    eventsToday,
    activeEvents,
    checkInsToday,
    checkInsAllTime,
    errorCount,
    errorsToday,
    criticalErrors,
    openDisputes,
    settlementDiscrepancies,
    stuckPendingPayments,
    failedWebhooks,
    bouncedEmails24h,
    verifiedSubaccounts,
    liveEventsResult,
    capacityResult,
    auditResult,
  ] = await Promise.all([
    safeCount(admin.from('events').select('*', { count: 'exact', head: true })),
    safeCount(admin.from('events').select('*', { count: 'exact', head: true }).gte('created_at', todayStart)),
    safeCount(admin.from('events').select('*', { count: 'exact', head: true }).eq('status', 'live')),
    safeCount(admin.from('entry_logs').select('*', { count: 'exact', head: true }).gte('scanned_at', todayStart)),
    safeCount(admin.from('entry_logs').select('*', { count: 'exact', head: true })),
    safeCount(admin.from('scan_errors').select('*', { count: 'exact', head: true })),
    safeCount(admin.from('scan_errors').select('*', { count: 'exact', head: true }).gte('created_at', todayStart)),
    safeCount(admin.from('scan_errors').select('*', { count: 'exact', head: true }).eq('severity', 'critical')),
    safeCount(admin.from('payments').select('*', { count: 'exact', head: true }).eq('status', 'disputed')),
    safeCount(admin.from('settlements').select('*', { count: 'exact', head: true }).eq('status', 'DISCREPANCY')),
    safeCount(
      admin
        .from('payments')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')
        .lt('created_at', pendingCutoff)
    ),
    safeCount(
      admin
        .from('webhook_events')
        .select('*', { count: 'exact', head: true })
        .or('signature_valid.eq.false,processing_error.not.is.null')
    ),
    safeCount(
      admin
        .from('email_logs')
        .select('*', { count: 'exact', head: true })
        .or(`bounced_at.gte.${dayAgo},complained_at.gte.${dayAgo}`)
    ),
    safeCount(
      admin
        .from('organizer_payment_settings')
        .select('*', { count: 'exact', head: true })
        .eq('is_verified', true)
    ),
    admin
      .from('events')
      .select('id, name, date, venue, registration_slug')
      .eq('status', 'live')
      .order('date', { ascending: true })
      .limit(6),
    admin
      .from('event_capacity_purchases')
      .select('blocks_purchased')
      .eq('status', 'paid'),
    admin
      .from('admin_audit_logs')
      .select('id, admin_email, action, target_type, target_label, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ])

  let signupsToday = 0
  let signupsThisWeek = 0
  let totalUsers = 0
  try {
    const users = await listAllAuthUsers(admin)
    totalUsers = users.length
    const todayTs = new Date(todayStart)
    const weekTs = new Date(weekStart)
    signupsToday = users.filter((u) => new Date(u.created_at) >= todayTs).length
    signupsThisWeek = users.filter((u) => new Date(u.created_at) >= weekTs).length
  } catch (err) {
    console.error('[admin-stats] listAllAuthUsers error:', err)
  }

  const totalCapacityBlocksSold = (capacityResult?.data ?? []).reduce(
    (sum, row) => sum + Number(row.blocks_purchased || 0),
    0
  )

  const liveEventsList: LiveEventSummary[] = Array.isArray(liveEventsResult?.data)
    ? liveEventsResult.data.map((e) => ({
        id: e.id,
        name: e.name,
        date: e.date,
        venue: e.venue,
        registration_slug: e.registration_slug ?? null,
      }))
    : []

  // Gracefully degrade if migration 063 hasn't been applied yet
  const recentAuditLogs: RecentAuditLogSummary[] =
    !auditResult?.error && Array.isArray(auditResult?.data)
      ? auditResult.data.map((row) => ({
          id: row.id,
          admin_email: row.admin_email,
          action: row.action,
          target_type: row.target_type,
          target_label: row.target_label ?? null,
          reason: row.reason ?? null,
          created_at: row.created_at,
        }))
      : []

  return {
    totalEvents,
    eventsToday,
    activeEvents,
    checkInsToday,
    checkInsAllTime,
    errorCount,
    errorsToday,
    criticalErrors,
    signupsToday,
    signupsThisWeek,
    totalUsers,
    openDisputes,
    settlementDiscrepancies,
    stuckPendingPayments,
    failedWebhooks,
    bouncedEmails24h,
    verifiedSubaccounts,
    totalCapacityBlocksSold,
    liveEventsList,
    recentAuditLogs,
    fetchedAt: new Date().toISOString(),
  }
}
