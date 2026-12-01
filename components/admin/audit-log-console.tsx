'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import {
  Search,
  RefreshCw,
  Loader2,
  FileSpreadsheet,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AdminPagination, formatAdminDate, statusPillClasses } from './admin-ui'

interface AuditLogRow {
  id: string
  admin_email: string
  action: string
  target_type: string
  target_id: string | null
  target_label: string | null
  reason: string | null
  metadata: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

export function AuditLogConsole() {
  const [items, setItems] = useState<AuditLogRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 25
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [actionPrefix, setActionPrefix] = useState('all')
  const [loading, setLoading] = useState(true)
  const [migrationRequired, setMigrationRequired] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  const loadLogs = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        q: debouncedQ,
        actionPrefix,
        page: String(page),
        pageSize: String(pageSize),
      })
      const res = await fetch(`/api/admin/audit?${params.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to load audit log')
      setItems(data.items ?? [])
      setTotal(data.total ?? 0)
      setMigrationRequired(Boolean(data.migrationRequired))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load audit log')
    } finally {
      setLoading(false)
    }
  }, [debouncedQ, actionPrefix, page])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  const exportUrl = `/api/admin/audit?format=csv&actionPrefix=${encodeURIComponent(
    actionPrefix
  )}&q=${encodeURIComponent(debouncedQ)}`

  return (
    <div className="space-y-6">
      {migrationRequired && (
        <div className="flex items-start gap-3 p-4 rounded-2xl border border-amber-500/35 bg-amber-500/10">
          <AlertCircle className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-amber-700 dark:text-amber-300">
              Audit Log Table Migration Pending
            </p>
            <p className="text-amber-800/90 dark:text-amber-200/80 mt-0.5">
              Apply <code className="font-mono">supabase/migrations/063_admin_audit_logs.sql</code> to
              enable persistent audit logging in Postgres.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search admin email, target, action, or reason..."
            className="pl-10 rounded-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={actionPrefix}
            onChange={(e) => {
              setActionPrefix(e.target.value)
              setPage(1)
            }}
            className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground"
          >
            <option value="all">All Action Domains</option>
            <option value="user">User Moderation</option>
            <option value="organizer">Organizer Payouts</option>
            <option value="event">Event Control</option>
            <option value="payment">Payments & Refunds</option>
            <option value="settlement">Settlements</option>
            <option value="webhook">Webhook Replay</option>
            <option value="scan_errors">Scan Error Purge</option>
            <option value="settings">Platform Settings</option>
          </select>

          <Button variant="signal" size="sm" asChild>
            <a href={exportUrl} target="_blank" rel="noreferrer">
              <FileSpreadsheet className="size-3.5" />
              Export CSV
            </a>
          </Button>

          <Button variant="outline" size="sm" onClick={loadLogs} disabled={loading}>
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/40 bg-card/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4">Admin</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Target</th>
                <th className="py-3.5 px-4">Reason</th>
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
                    Loading audit log…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    No audit log entries recorded for this filter.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const expanded = expandedId === row.id
                  return (
                    <Fragment key={row.id}>
                      <tr className="hover:bg-copper/5 transition-colors">
                        <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          {formatAdminDate(row.created_at)}
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">{row.admin_email}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusPillClasses(
                              row.action.includes('suspend') ||
                                row.action.includes('lockdown') ||
                                row.action.includes('purge')
                                ? 'critical'
                                : row.action.includes('refund')
                                ? 'pending'
                                : 'active'
                            )}`}
                          >
                            {row.action}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-foreground">
                            {row.target_label ?? row.target_id ?? '—'}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {row.target_type}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground max-w-xs truncate">
                          {row.reason ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setExpandedId(expanded ? null : row.id)}
                          >
                            {expanded ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )}
                            Diff
                          </Button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr key={`${row.id}-diff`} className="bg-stone-950/90 text-stone-100">
                          <td colSpan={6} className="p-4">
                            <div className="flex items-center justify-between text-[11px] font-mono text-stone-300 mb-2">
                              <span>Target ID: {row.target_id ?? 'N/A'}</span>
                              <span>IP: {row.ip_address ?? 'unknown'}</span>
                            </div>
                            <pre className="font-mono text-[11px] text-stone-100 overflow-x-auto">
                              {JSON.stringify(row.metadata ?? {}, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AdminPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
    </div>
  )
}
