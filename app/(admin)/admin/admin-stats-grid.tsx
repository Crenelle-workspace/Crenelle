'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  Calendar,
  CalendarCheck,
  Radio,
  ScanLine,
  Database,
  AlertTriangle,
  UserPlus,
  Users,
  RefreshCw,
  ShieldAlert,
  Scale,
  Clock,
  Webhook,
  MailX,
  CheckCircle2,
  ArrowRight,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Settings,
  Loader2,
  History,
  BadgeCheck,
  Layers,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { AdminStats } from '@/lib/supabase/admin-stats'
import { formatAdminDate, statusPillClasses } from '@/components/admin/admin-ui'

const POLL_INTERVAL_MS = 30_000

function useElapsed(from: Date | null): string {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!from) return
    const tick = () => {
      setElapsed(Math.floor((Date.now() - from.getTime()) / 1000))
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [from])

  if (!from) return ''
  if (elapsed < 5) return 'just now'
  if (elapsed < 60) return `${elapsed}s ago`
  return `${Math.floor(elapsed / 60)}m ago`
}

interface StatRow {
  label: string
  getValue: (s: AdminStats) => number | string
  icon: React.ReactNode
  sub: string
  accent?: (s: AdminStats) => 'positive' | 'warning' | 'neutral'
}

interface StatSection {
  heading: string
  href: string
  ctaLabel: string
  rows: StatRow[]
}

const SECTIONS: StatSection[] = [
  {
    heading: 'Platform — Events',
    href: '/admin/events',
    ctaLabel: 'Manage Events',
    rows: [
      {
        label: 'Total events on platform',
        getValue: (s) => s.totalEvents,
        icon: <Database className="size-4" />,
        sub: 'all time',
      },
      {
        label: 'Events created today',
        getValue: (s) => s.eventsToday,
        icon: <CalendarCheck className="size-4" />,
        sub: 'since midnight UTC',
      },
      {
        label: 'Active right now',
        getValue: (s) => s.activeEvents,
        icon: <Radio className="size-4" />,
        sub: 'status = live',
        accent: (s) => (s.activeEvents > 0 ? 'positive' : 'neutral'),
      },
    ],
  },
  {
    heading: 'Check-ins & Capacity',
    href: '/admin/events?status=live',
    ctaLabel: 'Live Doors',
    rows: [
      {
        label: 'Scans today',
        getValue: (s) => s.checkInsToday,
        icon: <ScanLine className="size-4" />,
        sub: 'since midnight UTC',
      },
      {
        label: 'Total scans all time',
        getValue: (s) => s.checkInsAllTime,
        icon: <ScanLine className="size-4" />,
        sub: 'entry_logs rows',
      },
      {
        label: 'Capacity blocks sold',
        getValue: (s) => s.totalCapacityBlocksSold,
        icon: <Layers className="size-4" />,
        sub: 'paid +100 seat upgrades',
      },
    ],
  },
  {
    heading: 'Users & Organizers',
    href: '/admin/users',
    ctaLabel: 'Manage Accounts',
    rows: [
      {
        label: 'Total registered accounts',
        getValue: (s) => s.totalUsers,
        icon: <Users className="size-4" />,
        sub: 'auth.users',
      },
      {
        label: 'New signups today',
        getValue: (s) => s.signupsToday,
        icon: <UserPlus className="size-4" />,
        sub: 'since midnight UTC',
        accent: (s) => (s.signupsToday > 0 ? 'positive' : 'neutral'),
      },
      {
        label: 'Verified payout subaccounts',
        getValue: (s) => s.verifiedSubaccounts,
        icon: <BadgeCheck className="size-4" />,
        sub: 'Paystack KYC verified',
        accent: (s) => (s.verifiedSubaccounts > 0 ? 'positive' : 'neutral'),
      },
      {
        label: 'New signups this week',
        getValue: (s) => s.signupsThisWeek,
        icon: <Calendar className="size-4" />,
        sub: 'last 7 days',
      },
    ],
  },
  {
    heading: 'Errors & Telemetry',
    href: '/admin/operations?tab=scan_errors',
    ctaLabel: 'Inspect Errors',
    rows: [
      {
        label: 'Scan errors all time',
        getValue: (s) => s.errorCount,
        icon: <AlertTriangle className="size-4" />,
        sub: 'scan_errors rows',
        accent: (s) => (s.errorCount > 0 ? 'warning' : 'neutral'),
      },
      {
        label: 'Scan errors today',
        getValue: (s) => s.errorsToday,
        icon: <AlertTriangle className="size-4" />,
        sub: 'since midnight UTC',
        accent: (s) => (s.errorsToday > 0 ? 'warning' : 'neutral'),
      },
      {
        label: 'Critical errors all time',
        getValue: (s) => s.criticalErrors,
        icon: <AlertTriangle className="size-4" />,
        sub: 'severity = critical',
        accent: (s) => (s.criticalErrors > 0 ? 'warning' : 'neutral'),
      },
    ],
  },
]

interface AdminStatsGridProps {
  initialStats: AdminStats
}

export function AdminStatsGrid({ initialStats }: AdminStatsGridProps) {
  const [stats, setStats] = useState<AdminStats>(initialStats)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(
    () => new Date(initialStats.fetchedAt)
  )
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState(false)
  const [runningOp, setRunningOp] = useState<'reconcile' | 'sweep' | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const elapsed = useElapsed(lastUpdated)

  const refresh = useCallback(async () => {
    setIsRefreshing(true)
    setError(false)
    try {
      const res = await fetch('/api/admin/stats', { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: AdminStats = await res.json()
      setStats(data)
      setLastUpdated(new Date(data.fetchedAt))
    } catch (err) {
      console.error('[AdminStatsGrid] poll failed:', err)
      setError(true)
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    intervalRef.current = setInterval(refresh, POLL_INTERVAL_MS)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [refresh])

  const handleReconcile = async () => {
    setRunningOp('reconcile')
    try {
      const res = await fetch('/api/admin/operations/reconcile-settlements', {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Reconciliation failed')
      toast.success(
        `Reconciled ${data.processed ?? 0} subaccount(s): ${data.totalNewSettlements ?? 0} new settlement(s), ${data.totalDiscrepancies ?? 0} discrepancy(ies).`
      )
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Settlement reconciliation failed')
    } finally {
      setRunningOp(null)
    }
  }

  const handleSweepPending = async () => {
    setRunningOp('sweep')
    try {
      const res = await fetch('/api/admin/operations/sweep-pending', {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Sweep failed')
      toast.success(
        data.total > 0
          ? `Swept ${data.total} pending payment(s).`
          : 'No stuck pending payments (>15m) found.'
      )
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Pending payment sweep failed')
    } finally {
      setRunningOp(null)
    }
  }

  const attentionItems = [
    {
      key: 'disputes',
      label: 'Open Disputes',
      count: stats.openDisputes,
      href: '/admin/payments?tab=disputes',
      icon: ShieldAlert,
      severity: 'red' as const,
    },
    {
      key: 'discrepancies',
      label: 'Settlement Discrepancies',
      count: stats.settlementDiscrepancies,
      href: '/admin/payments?tab=settlements&status=DISCREPANCY',
      icon: Scale,
      severity: 'red' as const,
    },
    {
      key: 'pending',
      label: 'Stuck Pending Payments',
      count: stats.stuckPendingPayments,
      href: '/admin/payments?tab=transactions&status=pending',
      icon: Clock,
      severity: 'copper' as const,
    },
    {
      key: 'webhooks',
      label: 'Webhook Errors',
      count: stats.failedWebhooks,
      href: '/admin/operations?tab=webhooks',
      icon: Webhook,
      severity: 'red' as const,
    },
    {
      key: 'critical',
      label: 'Critical Scan Errors',
      count: stats.criticalErrors,
      href: '/admin/operations?tab=scan_errors&severity=critical',
      icon: AlertTriangle,
      severity: 'red' as const,
    },
    {
      key: 'bounces',
      label: 'Email Bounces (24h)',
      count: stats.bouncedEmails24h,
      href: '/admin/operations?tab=emails&emailStatus=bounced',
      icon: MailX,
      severity: 'copper' as const,
    },
  ].filter((item) => item.count > 0)

  const localTime = lastUpdated
    ? lastUpdated.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : ''

  return (
    <div className="space-y-8">
      {/* ── Live Status & Quick Operations Toolbar ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                error ? 'bg-red-500 animate-ping' : 'bg-emerald-500 animate-ping'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                error ? 'bg-red-500' : 'bg-emerald-500'
              }`}
            />
          </span>
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {error ? 'Poll failed · retrying' : `Live · auto-refreshes every 30s`}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground/70 hidden sm:inline">
            · Updated {elapsed || 'just now'} ({localTime})
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={isRefreshing}
            aria-label="Refresh stats now"
            className="flex items-center justify-center w-7 h-7 rounded-full border border-border/50 bg-card/60 text-muted-foreground hover:text-foreground hover:border-copper/40 transition-all cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`size-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="signal"
            size="sm"
            disabled={runningOp !== null}
            onClick={handleReconcile}
          >
            {runningOp === 'reconcile' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Scale className="size-3.5" />
            )}
            Reconcile Settlements
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={runningOp !== null}
            onClick={handleSweepPending}
          >
            {runningOp === 'sweep' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <CreditCard className="size-3.5" />
            )}
            Sweep Stuck Payments
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/admin/revenue/export?format=csv" target="_blank" rel="noreferrer">
              <FileSpreadsheet className="size-3.5 text-copper" />
              Revenue CSV
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/admin/revenue/export?format=pdf" target="_blank" rel="noreferrer">
              <FileText className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              Revenue PDF
            </a>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/settings">
              <Settings className="size-3.5" />
              Settings
            </Link>
          </Button>
        </div>
      </div>

      {/* ── Attention Required Queue Strip ── */}
      <section aria-label="Operational alerts">
        {attentionItems.length === 0 ? (
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-sans text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  All Systems Nominal
                </p>
                <p className="font-sans text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  Zero open payment disputes, zero settlement discrepancies, and no pending webhook or scan error alerts.
                </p>
              </div>
            </div>
            <Link
              href="/admin/operations?tab=health"
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
            >
              System Health →
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {attentionItems.map((item) => {
              const Icon = item.icon
              const isRed = item.severity === 'red'
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all hover:scale-[1.01] ${
                    isRed
                      ? 'border-red-500/35 bg-red-500/10 hover:bg-red-500/15'
                      : 'border-copper/35 bg-copper/10 hover:bg-copper/15'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-xl shrink-0 ${
                        isRed
                          ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                          : 'bg-copper/15 text-copper'
                      }`}
                    >
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-sans text-xs font-bold text-foreground truncate">
                        {item.label}
                      </p>
                      <p
                        className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                          isRed ? 'text-red-600 dark:text-red-400' : 'text-copper'
                        }`}
                      >
                        Requires Review
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <span
                      className={`font-display text-2xl font-bold tabular-nums ${
                        isRed ? 'text-red-600 dark:text-red-400' : 'text-copper'
                      }`}
                    >
                      {item.count}
                    </span>
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* ── Platform KPI Grids ── */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-2 gap-6 transition-opacity duration-300 ${
          isRefreshing ? 'opacity-70' : 'opacity-100'
        }`}
      >
        {SECTIONS.map((section) => (
          <section
            key={section.heading}
            className="bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl overflow-hidden shadow-lg"
            aria-labelledby={`section-${section.heading.replace(/\s+/g, '-').toLowerCase()}`}
          >
            <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-1.5 h-4 bg-copper rounded-full shrink-0" aria-hidden="true" />
                <h2
                  id={`section-${section.heading.replace(/\s+/g, '-').toLowerCase()}`}
                  className="font-sans text-xs font-bold uppercase tracking-wider text-foreground"
                >
                  {section.heading}
                </h2>
              </div>
              <Link
                href={section.href}
                className="font-mono text-[10px] font-bold uppercase tracking-wider text-copper hover:underline inline-flex items-center gap-1"
              >
                {section.ctaLabel}
                <ArrowRight className="size-3" />
              </Link>
            </div>

            <div className="divide-y divide-border/50" role="list">
              {section.rows.map((row) => {
                const value = row.getValue(stats)
                const accentKey = row.accent ? row.accent(stats) : 'neutral'

                return (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-6 py-4"
                    role="listitem"
                  >
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <span aria-hidden="true">{row.icon}</span>
                      <span className="font-sans text-xs uppercase tracking-[0.12em]">
                        {row.label}
                      </span>
                    </div>

                    <div className="flex flex-col items-end gap-0.5 shrink-0 ml-4">
                      <span
                        className={`font-display text-3xl font-semibold leading-none tabular-nums ${
                          accentKey === 'positive'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : accentKey === 'warning'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-foreground'
                        }`}
                      >
                        {value}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground/70">
                        {row.sub}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {/* ── Operational Split: Live Events & Recent Admin Activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Events Right Now */}
        <section className="bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl overflow-hidden shadow-lg">
          <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Radio className="size-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                Live Events Right Now
              </h2>
            </div>
            <Link
              href="/admin/events?status=live"
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-copper hover:underline"
            >
              View All →
            </Link>
          </div>

          {stats.liveEventsList.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No events currently in <span className="font-mono text-foreground">live</span> status.
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {stats.liveEventsList.map((evt) => (
                <div key={evt.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-sans text-xs font-bold text-foreground truncate">{evt.name}</p>
                    <p className="font-sans text-[11px] text-muted-foreground truncate">
                      {evt.venue} · {evt.date}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild className="shrink-0">
                    <Link href={`/admin/events?eventId=${evt.id}`}>Manage</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Admin Activity */}
        <section className="bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl overflow-hidden shadow-lg">
          <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <History className="size-4 text-copper" />
              <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                Recent Admin Activity
              </h2>
            </div>
            <Link
              href="/admin/audit"
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-copper hover:underline"
            >
              Full Audit Log →
            </Link>
          </div>

          {stats.recentAuditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No administrative actions recorded yet. Every mutation in the console will appear here.
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {stats.recentAuditLogs.map((log) => (
                <div key={log.id} className="px-6 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusPillClasses(
                          log.action.includes('suspend') || log.action.includes('lockdown') || log.action.includes('purge')
                            ? 'critical'
                            : log.action.includes('refund') || log.action.includes('override')
                            ? 'pending'
                            : 'active'
                        )}`}
                      >
                        {log.action}
                      </span>
                      {log.target_label && (
                        <span className="font-sans text-xs font-semibold text-foreground truncate max-w-48">
                          {log.target_label}
                        </span>
                      )}
                    </div>
                    <p className="font-sans text-[11px] text-muted-foreground mt-1 truncate">
                      {log.admin_email}
                      {log.reason ? ` — ${log.reason}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                    {formatAdminDate(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
