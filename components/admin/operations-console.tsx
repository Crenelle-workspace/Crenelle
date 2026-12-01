'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Search,
  RefreshCw,
  Loader2,
  Webhook,
  AlertTriangle,
  Mail,
  Activity,
  RotateCw,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { AdminPagination, formatAdminDate, statusPillClasses } from './admin-ui'

type OperationsTab = 'webhooks' | 'scan_errors' | 'emails' | 'health'

interface WebhookRow {
  id: string
  source: string
  event_type: string | null
  paystack_reference: string | null
  raw_payload: unknown
  signature_valid: boolean
  processed: boolean
  processing_error: string | null
  received_at: string
  processed_at: string | null
}

interface ScanErrorRow {
  id: string
  event_id: string | null
  scanner_link_id: string | null
  eventName: string | null
  error_code: string
  message: string | null
  severity: string
  raw_payload: unknown
  ip_hash: string | null
  created_at: string
}

interface EmailLogRow {
  id: string
  event_id: string
  eventName: string | null
  recipient_email: string
  email_type: string
  subject: string | null
  sent_at: string
  provider: string
  opened_count: number
  clicked_count: number
  delivered_at: string | null
  bounced_at: string | null
  complained_at: string | null
}

interface HealthData {
  db: { ok: boolean; latencyMs: number; error: string | null }
  envChecks: Array<{ key: string; label: string; configured: boolean }>
  crons: Array<{ path: string; schedule: string; description: string }>
  checkedAt: string
}

export function OperationsConsole() {
  const searchParams = useSearchParams()
  const initialTab = (searchParams.get('tab') as OperationsTab) || 'webhooks'
  const initialSeverity = searchParams.get('severity') ?? 'all'
  const initialEmailStatus = searchParams.get('emailStatus') ?? 'all'

  const [tab, setTab] = useState<OperationsTab>(
    ['webhooks', 'scan_errors', 'emails', 'health'].includes(initialTab)
      ? initialTab
      : 'webhooks'
  )
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [total, setTotal] = useState(0)
  const [items, setItems] = useState<unknown[]>([])
  const [emailMetrics, setEmailMetrics] = useState<{
    sent: number
    delivered: number
    opened: number
    bounced: number
    complained: number
  } | null>(null)
  const [health, setHealth] = useState<HealthData | null>(null)
  const [loading, setLoading] = useState(true)

  // Filters
  const [sigFilter, setSigFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState(initialSeverity)
  const [emailStatusFilter, setEmailStatusFilter] = useState(initialEmailStatus)
  const [providerFilter, setProviderFilter] = useState('all')

  // Modals & mutations
  const [jsonInspect, setJsonInspect] = useState<{ title: string; payload: unknown } | null>(null)
  const [replayingId, setReplayingId] = useState<string | null>(null)
  const [purgeOpen, setPurgeOpen] = useState(false)
  const [purgeDays, setPurgeDays] = useState('30')
  const [purgeSeverity, setPurgeSeverity] = useState('all')
  const [purgeReason, setPurgeReason] = useState('')
  const [purging, setPurging] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        tab,
        q: debouncedQ,
        page: String(page),
        pageSize: String(pageSize),
      })
      if (tab === 'webhooks') params.set('signatureValid', sigFilter)
      if (tab === 'scan_errors') params.set('severity', severityFilter)
      if (tab === 'emails') {
        params.set('emailStatus', emailStatusFilter)
        params.set('provider', providerFilter)
      }

      const res = await fetch(`/api/admin/operations?${params.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to load operations data')

      if (tab === 'health') {
        setHealth(data)
      } else {
        setItems(data.items ?? [])
        setTotal(data.total ?? 0)
        if (data.metrics7d) setEmailMetrics(data.metrics7d)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [tab, debouncedQ, page, sigFilter, severityFilter, emailStatusFilter, providerFilter])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleReplay = async (webhookId: string) => {
    setReplayingId(webhookId)
    try {
      const res = await fetch('/api/admin/operations/replay-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookEventId: webhookId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Replay failed')
      toast.success(`Webhook replayed (${data.outcome ?? 'ok'}).`)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Webhook replay failed')
    } finally {
      setReplayingId(null)
    }
  }

  const handlePurge = async (e: React.FormEvent) => {
    e.preventDefault()
    const days = Number.parseInt(purgeDays, 10)
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      toast.error('Retention days must be between 1 and 365.')
      return
    }
    if (purgeReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    setPurging(true)
    try {
      const res = await fetch('/api/admin/operations/scan-errors', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          olderThanDays: days,
          severity: purgeSeverity,
          reason: purgeReason.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Purge failed')
      toast.success(`Purged ${data.deletedCount ?? 0} scan error row(s).`)
      setPurgeOpen(false)
      setPurgeReason('')
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Purge failed')
    } finally {
      setPurging(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as OperationsTab)
            setPage(1)
          }}
        >
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="webhooks">
              <Webhook className="size-3.5" />
              Paystack Webhooks
            </TabsTrigger>
            <TabsTrigger value="scan_errors">
              <AlertTriangle className="size-3.5" />
              Scan Errors
            </TabsTrigger>
            <TabsTrigger value="emails">
              <Mail className="size-3.5" />
              Email Deliverability
            </TabsTrigger>
            <TabsTrigger value="health">
              <Activity className="size-3.5" />
              System Health
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === 'scan_errors' && (
          <Button variant="danger" size="sm" onClick={() => setPurgeOpen(true)}>
            <Trash2 className="size-3.5" />
            Purge Old Errors
          </Button>
        )}
      </div>

      {tab !== 'health' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search reference, error code, or recipient..."
              className="pl-10 rounded-full"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === 'webhooks' && (
              <select
                value={sigFilter}
                onChange={(e) => {
                  setSigFilter(e.target.value)
                  setPage(1)
                }}
                className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground"
              >
                <option value="all">All Signatures</option>
                <option value="true">Valid Signature</option>
                <option value="false">Invalid Signature</option>
              </select>
            )}
            {tab === 'scan_errors' && (
              <select
                value={severityFilter}
                onChange={(e) => {
                  setSeverityFilter(e.target.value)
                  setPage(1)
                }}
                className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            )}
            {tab === 'emails' && (
              <>
                <select
                  value={emailStatusFilter}
                  onChange={(e) => {
                    setEmailStatusFilter(e.target.value)
                    setPage(1)
                  }}
                  className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground"
                >
                  <option value="all">All Delivery States</option>
                  <option value="delivered">Delivered</option>
                  <option value="opened">Opened</option>
                  <option value="bounced">Bounced</option>
                  <option value="complained">Complained</option>
                </select>
                <select
                  value={providerFilter}
                  onChange={(e) => {
                    setProviderFilter(e.target.value)
                    setPage(1)
                  }}
                  className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground"
                >
                  <option value="all">All Providers</option>
                  <option value="resend">Resend</option>
                  <option value="zoho_cpaas">Zoho CPaaS</option>
                </select>
              </>
            )}
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      )}

      {/* Email 7d Metric Strip */}
      {tab === 'emails' && emailMetrics && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Sent (7d)', value: emailMetrics.sent, tone: 'text-foreground' },
            { label: 'Delivered', value: emailMetrics.delivered, tone: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Opened', value: emailMetrics.opened, tone: 'text-copper' },
            { label: 'Bounced', value: emailMetrics.bounced, tone: 'text-red-600 dark:text-red-400' },
            { label: 'Complained', value: emailMetrics.complained, tone: 'text-red-600 dark:text-red-400' },
          ].map((m) => (
            <div key={m.label} className="p-3.5 rounded-2xl bg-card/40 border border-border/40">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">{m.label}</p>
              <p className={`font-display text-2xl font-bold mt-1 ${m.tone}`}>{m.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Health View */}
      {tab === 'health' ? (
        loading || !health ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
            Checking system telemetry…
          </div>
        ) : (
          <div className="space-y-6">
            <div className="p-5 rounded-2xl border border-border/40 bg-card/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {health.db.ok ? (
                  <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="size-5 text-red-600 dark:text-red-400" />
                )}
                <div>
                  <p className="font-sans text-sm font-bold text-foreground">
                    Supabase Postgres Connectivity
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {health.db.ok
                      ? `Healthy round-trip latency: ${health.db.latencyMs} ms`
                      : `Error: ${health.db.error}`}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={loadData}>
                <RefreshCw className="size-3.5" />
                Re-check
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {health.envChecks.map((env) => (
                <div
                  key={env.key}
                  className="p-4 rounded-2xl border border-border/40 bg-card/30 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-foreground">{env.label}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">{env.key}</p>
                  </div>
                  <span
                    className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                      env.configured ? 'active' : 'failed'
                    )}`}
                  >
                    {env.configured ? 'Configured' : 'Missing'}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-border/40 bg-card/30 p-5 space-y-3">
              <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                Scheduled Vercel Cron Jobs
              </h3>
              <div className="divide-y divide-border/30">
                {health.crons.map((c) => (
                  <div key={c.path} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-mono font-bold text-copper">{c.path}</p>
                      <p className="text-muted-foreground">{c.description}</p>
                    </div>
                    <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-stone-500/10 border border-border/40 shrink-0">
                      {c.schedule}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      ) : (
        <>
          <div className="rounded-2xl border border-border/40 bg-card/30 overflow-hidden">
            <div className="overflow-x-auto">
              {tab === 'webhooks' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                      <th className="py-3.5 px-4">Event Type / Reference</th>
                      <th className="py-3.5 px-4">Signature</th>
                      <th className="py-3.5 px-4">Processing</th>
                      <th className="py-3.5 px-4 text-right">Received</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          Loading webhooks…
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          No webhook events found.
                        </td>
                      </tr>
                    ) : (
                      (items as WebhookRow[]).map((w) => (
                        <tr key={w.id} className="hover:bg-copper/5 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono text-[11px] font-bold text-foreground">
                              {w.event_type ?? 'unknown'}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {w.paystack_reference ?? 'no reference'}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                                w.signature_valid ? 'active' : 'invalid'
                              )}`}
                            >
                              {w.signature_valid ? 'Valid HMAC' : 'Invalid'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {w.processing_error ? (
                              <span className="text-red-600 dark:text-red-400 font-mono text-[10px]">
                                Error: {w.processing_error}
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {w.processed ? 'Replayed / Processed' : 'Logged'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[11px] text-muted-foreground">
                            {formatAdminDate(w.received_at)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setJsonInspect({
                                    title: `Webhook ${w.event_type ?? w.id}`,
                                    payload: w.raw_payload,
                                  })
                                }
                              >
                                <Eye className="size-3.5" />
                                Payload
                              </Button>
                              {w.signature_valid && (
                                <Button
                                  variant="signal"
                                  size="sm"
                                  disabled={replayingId === w.id}
                                  onClick={() => handleReplay(w.id)}
                                >
                                  {replayingId === w.id ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <RotateCw className="size-3" />
                                  )}
                                  Replay
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {tab === 'scan_errors' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                      <th className="py-3.5 px-4">Error Code</th>
                      <th className="py-3.5 px-4">Severity</th>
                      <th className="py-3.5 px-4">Event / Message</th>
                      <th className="py-3.5 px-4 text-right">Time</th>
                      <th className="py-3.5 px-4 text-right">Payload</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          Loading scan errors…
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          No scan errors matching filter.
                        </td>
                      </tr>
                    ) : (
                      (items as ScanErrorRow[]).map((e) => (
                        <tr key={e.id} className="hover:bg-copper/5 transition-colors">
                          <td className="py-3 px-4 font-mono text-[11px] font-bold text-foreground">
                            {e.error_code}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                                e.severity
                              )}`}
                            >
                              {e.severity}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-foreground">{e.eventName ?? 'Unresolved Event'}</p>
                            <p className="text-[11px] text-muted-foreground truncate max-w-md">
                              {e.message ?? 'No message'}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[11px] text-muted-foreground">
                            {formatAdminDate(e.created_at)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setJsonInspect({
                                  title: `Scan Error — ${e.error_code}`,
                                  payload: {
                                    raw_payload: e.raw_payload,
                                    ip_hash: e.ip_hash,
                                    scanner_link_id: e.scanner_link_id,
                                  },
                                })
                              }
                            >
                              <Eye className="size-3.5" />
                              Inspect
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {tab === 'emails' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                      <th className="py-3.5 px-4">Recipient / Subject</th>
                      <th className="py-3.5 px-4">Event / Provider</th>
                      <th className="py-3.5 px-4">Delivery State</th>
                      <th className="py-3.5 px-4 text-center">Opens / Clicks</th>
                      <th className="py-3.5 px-4 text-right">Sent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          Loading email logs…
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          No email logs found.
                        </td>
                      </tr>
                    ) : (
                      (items as EmailLogRow[]).map((m) => {
                        const state = m.complained_at
                          ? 'complained'
                          : m.bounced_at
                          ? 'bounced'
                          : m.delivered_at
                          ? 'delivered'
                          : 'pending'
                        return (
                          <tr key={m.id} className="hover:bg-copper/5 transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-foreground">{m.recipient_email}</p>
                              <p className="text-[11px] text-muted-foreground truncate max-w-xs">
                                {m.subject ?? m.email_type}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-foreground">{m.eventName ?? m.event_id}</p>
                              <p className="font-mono text-[10px] text-muted-foreground">
                                {m.provider}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                                  state
                                )}`}
                              >
                                {state}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center font-mono">
                              {m.opened_count} / {m.clicked_count}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-[11px] text-muted-foreground">
                              {formatAdminDate(m.sent_at)}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <AdminPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
        </>
      )}

      {/* JSON Payload Dialog */}
      <Dialog open={Boolean(jsonInspect)} onOpenChange={(o) => !o && setJsonInspect(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{jsonInspect?.title}</DialogTitle>
          </DialogHeader>
          <pre className="p-4 rounded-xl bg-stone-950 text-stone-100 font-mono text-[11px] overflow-auto max-h-[60vh]">
            {JSON.stringify(jsonInspect?.payload ?? {}, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>

      {/* Purge Scan Errors Dialog */}
      <Dialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Purge Old Scan Errors</DialogTitle>
            <DialogDescription>
              Permanently delete historical scan_errors rows older than the selected retention window.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePurge} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                  Older Than (Days)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="365"
                  value={purgeDays}
                  onChange={(e) => setPurgeDays(e.target.value)}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                  Severity
                </label>
                <select
                  value={purgeSeverity}
                  onChange={(e) => setPurgeSeverity(e.target.value)}
                  className="w-full h-9 bg-card border border-border/60 rounded-lg px-2.5 text-xs text-foreground"
                >
                  <option value="all">All Severities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                Audit Reason (Required)
              </label>
              <Input
                value={purgeReason}
                onChange={(e) => setPurgeReason(e.target.value)}
                placeholder="Reason for log retention purge..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setPurgeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" disabled={purging}>
                {purging && <Loader2 className="size-3.5 animate-spin" />}
                Purge Rows
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
