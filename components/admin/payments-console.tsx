'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  Search,
  RefreshCw,
  Loader2,
  Scale,
  CreditCard,
  ShieldAlert,
  RotateCcw,
  CheckCircle2,
  Eye,
  Layers,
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
import {
  AdminPagination,
  formatAdminDate,
  formatKoboMoney,
  statusPillClasses,
} from './admin-ui'

type PaymentsTab = 'transactions' | 'disputes' | 'capacity' | 'settlements'

interface PaymentItem {
  id: string
  event_id: string
  eventName: string
  paystack_reference: string
  amount_kobo: number
  net_crenelle_revenue_kobo: number | null
  organiser_amount_kobo: number | null
  currency: string
  status: string
  payer_email: string
  payer_name: string | null
  paystack_channel: string | null
  paid_at: string | null
  created_at: string
  disputePayload?: unknown
}

interface CapacityItem {
  id: string
  event_id: string
  eventName: string
  paystack_reference: string
  blocks_purchased: number
  seats_added: number
  amount_kobo: number
  net_crenelle_revenue_kobo: number | null
  currency: string
  status: string
  payer_email: string
  paid_at: string | null
  created_at: string
}

interface SettlementItem {
  id: string
  organizer_id: string
  organizerEmail: string
  paystack_settlement_id: string
  transfer_reference: string | null
  settlement_date: string
  total_amount: number
  status: 'PENDING' | 'MATCHED' | 'DISCREPANCY'
  transactionCount: number
}

interface SettlementDetail {
  settlement: SettlementItem
  transactions: Array<{
    payment_id: string
    amount_settled: number
    payments: {
      id: string
      paystack_reference: string
      amount_kobo: number
      organiser_amount_kobo: number | null
      payer_email: string
      status: string
      currency: string
      events?: { id: string; name: string } | null
    } | null
  }>
}

export function PaymentsConsole() {
  const searchParams = useSearchParams()
  const initialTab = (searchParams.get('tab') as PaymentsTab) || 'transactions'
  const initialQ = searchParams.get('q') ?? ''
  const initialStatus = searchParams.get('status') ?? 'all'

  const [tab, setTab] = useState<PaymentsTab>(
    ['transactions', 'disputes', 'capacity', 'settlements'].includes(initialTab)
      ? initialTab
      : 'transactions'
  )
  const [q, setQ] = useState(initialQ)
  const [debouncedQ, setDebouncedQ] = useState(initialQ)
  const [status, setStatus] = useState(initialStatus)
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [total, setTotal] = useState(0)
  const [items, setItems] = useState<unknown[]>([])
  const [badges, setBadges] = useState({
    openDisputes: 0,
    discrepancySettlements: 0,
    stuckPendingCount: 0,
  })
  const [loading, setLoading] = useState(true)
  const [runningOp, setRunningOp] = useState<'sweep' | 'reconcile' | string | null>(null)

  // Refund Dialog
  const [refundTarget, setRefundTarget] = useState<PaymentItem | null>(null)
  const [refundAmountNaira, setRefundAmountNaira] = useState('')
  const [refundReason, setRefundReason] = useState('')

  // Payload Inspector Dialog (for disputes)
  const [payloadView, setPayloadView] = useState<{ title: string; payload: unknown } | null>(null)

  // Settlement Inspector Dialog
  const [settlementDetail, setSettlementDetail] = useState<SettlementDetail | null>(null)
  const [settlementLoading, setSettlementLoading] = useState(false)
  const [resolveReason, setResolveReason] = useState('')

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
        status,
        page: String(page),
        pageSize: String(pageSize),
      })
      const res = await fetch(`/api/admin/payments?${params.toString()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load payment records')
      const data = await res.json()
      setItems(data.items ?? [])
      setTotal(data.total ?? 0)
      if (data.badges) setBadges(data.badges)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load payments')
    } finally {
      setLoading(false)
    }
  }, [tab, debouncedQ, status, page])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSweep = async () => {
    setRunningOp('sweep')
    try {
      const res = await fetch('/api/admin/operations/sweep-pending', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Sweep failed')
      toast.success(
        data.total > 0
          ? `Verified ${data.total} pending transaction(s).`
          : 'No stuck pending transactions (>15m) found.'
      )
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Pending sweep failed')
    } finally {
      setRunningOp(null)
    }
  }

  const handleReconcile = async () => {
    setRunningOp('reconcile')
    try {
      const res = await fetch('/api/admin/operations/reconcile-settlements', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Reconciliation failed')
      toast.success(
        `Reconciled ${data.processed ?? 0} subaccount(s): ${data.totalNewSettlements ?? 0} new, ${data.totalDiscrepancies ?? 0} discrepancy(ies).`
      )
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Settlement reconciliation failed')
    } finally {
      setRunningOp(null)
    }
  }

  const handleVerifySingle = async (id: string, kind: 'ticket' | 'capacity') => {
    setRunningOp(id)
    try {
      const res = await fetch(`/api/admin/payments/${id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Verification failed')
      toast.success(`Paystack verify outcome: ${data.result?.outcome ?? 'checked'}`)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed')
    } finally {
      setRunningOp(null)
    }
  }

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!refundTarget) return
    if (refundReason.trim().length < 3) {
      toast.error('Please enter a refund reason (min 3 characters).')
      return
    }
    const parsedNaira = refundAmountNaira.trim() ? Number(refundAmountNaira) : undefined
    if (parsedNaira !== undefined && (!Number.isFinite(parsedNaira) || parsedNaira <= 0)) {
      toast.error('Partial refund amount must be positive.')
      return
    }

    setRunningOp(refundTarget.id)
    try {
      const res = await fetch(`/api/admin/payments/${refundTarget.id}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountKobo: parsedNaira !== undefined ? Math.round(parsedNaira * 100) : undefined,
          reason: refundReason.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Refund failed')
      toast.success(
        data.isFullRefund
          ? 'Full refund issued via Paystack and ticket marked refunded.'
          : 'Partial refund issued via Paystack.'
      )
      setRefundTarget(null)
      setRefundAmountNaira('')
      setRefundReason('')
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Refund failed')
    } finally {
      setRunningOp(null)
    }
  }

  const openSettlement = async (id: string) => {
    setSettlementLoading(true)
    setResolveReason('')
    try {
      const res = await fetch(`/api/admin/settlements/${id}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to load settlement')
      setSettlementDetail(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load settlement')
    } finally {
      setSettlementLoading(false)
    }
  }

  const handleResolveSettlement = async (nextStatus: 'MATCHED' | 'DISCREPANCY') => {
    if (!settlementDetail) return
    if (resolveReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    setRunningOp(settlementDetail.settlement.id)
    try {
      const res = await fetch(`/api/admin/settlements/${settlementDetail.settlement.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, reason: resolveReason.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to update settlement')
      toast.success(`Settlement marked as ${nextStatus}.`)
      setSettlementDetail(null)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
    } finally {
      setRunningOp(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as PaymentsTab)
            setStatus('all')
            setPage(1)
          }}
        >
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="transactions">
              <CreditCard className="size-3.5" />
              Transactions
              {badges.stuckPendingCount > 0 && (
                <span className="ml-1 font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-copper/20 text-copper">
                  {badges.stuckPendingCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="disputes">
              <ShieldAlert className="size-3.5" />
              Disputes
              {badges.openDisputes > 0 && (
                <span className="ml-1 font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-red-500 text-white">
                  {badges.openDisputes}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="capacity">
              <Layers className="size-3.5" />
              Capacity Blocks
            </TabsTrigger>
            <TabsTrigger value="settlements">
              <Scale className="size-3.5" />
              Settlements
              {badges.discrepancySettlements > 0 && (
                <span className="ml-1 font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-red-500 text-white">
                  {badges.discrepancySettlements}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={runningOp !== null}
            onClick={handleSweep}
          >
            {runningOp === 'sweep' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <CreditCard className="size-3.5 text-copper" />
            )}
            Sweep Stuck Pending
          </Button>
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
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              tab === 'settlements'
                ? 'Search Paystack settlement ID or transfer ref...'
                : 'Search Paystack reference or payer email...'
            }
            className="pl-10 rounded-full"
          />
        </div>

        <div className="flex items-center gap-2">
          {tab === 'transactions' && (
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
              className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="disputed">Disputed</option>
              <option value="refunded">Refunded</option>
              <option value="failed">Failed</option>
              <option value="abandoned">Abandoned</option>
            </select>
          )}
          {tab === 'settlements' && (
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
              className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="MATCHED">MATCHED</option>
              <option value="DISCREPANCY">DISCREPANCY</option>
              <option value="PENDING">PENDING</option>
            </select>
          )}
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Table Content */}
      <div className="rounded-2xl border border-border/40 bg-card/30 overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'transactions' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                  <th className="py-3.5 px-4">Reference / Payer</th>
                  <th className="py-3.5 px-4">Event</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">GMV</th>
                  <th className="py-3.5 px-4 text-right">Net Crenelle</th>
                  <th className="py-3.5 px-4 text-right">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
                      Loading transactions…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      No payment records found.
                    </td>
                  </tr>
                ) : (
                  (items as PaymentItem[]).map((p) => (
                    <tr key={p.id} className="hover:bg-copper/5 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono text-[11px] font-bold text-foreground">
                          {p.paystack_reference}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.payer_email}
                          {p.paystack_channel ? ` · ${p.paystack_channel}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/events?eventId=${p.event_id}`}
                          className="text-copper hover:underline font-medium"
                        >
                          {p.eventName}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-foreground">
                        {formatKoboMoney(p.amount_kobo, p.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-copper">
                        {formatKoboMoney(p.net_crenelle_revenue_kobo, p.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] text-muted-foreground">
                        {formatAdminDate(p.paid_at ?? p.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {p.status === 'pending' && (
                            <Button
                              variant="signal"
                              size="sm"
                              disabled={runningOp === p.id}
                              onClick={() => handleVerifySingle(p.id, 'ticket')}
                            >
                              {runningOp === p.id ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                'Verify Now'
                              )}
                            </Button>
                          )}
                          {p.status === 'paid' && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={runningOp === p.id}
                              onClick={() => {
                                setRefundTarget(p)
                                setRefundAmountNaira('')
                                setRefundReason('')
                              }}
                            >
                              <RotateCcw className="size-3" />
                              Refund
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

          {tab === 'disputes' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                  <th className="py-3.5 px-4">Reference</th>
                  <th className="py-3.5 px-4">Payer</th>
                  <th className="py-3.5 px-4">Event</th>
                  <th className="py-3.5 px-4 text-right">Disputed Amount</th>
                  <th className="py-3.5 px-4 text-right">Flagged</th>
                  <th className="py-3.5 px-4 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      Loading disputes…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-emerald-600 dark:text-emerald-400 font-semibold">
                      Zero open chargeback disputes.
                    </td>
                  </tr>
                ) : (
                  (items as PaymentItem[]).map((p) => (
                    <tr key={p.id} className="bg-red-500/5 hover:bg-red-500/10 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] font-bold text-red-600 dark:text-red-400">
                        {p.paystack_reference}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-foreground">{p.payer_name || p.payer_email}</p>
                        <p className="text-[11px] text-muted-foreground">{p.payer_email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/events?eventId=${p.event_id}`}
                          className="text-copper hover:underline font-medium"
                        >
                          {p.eventName}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-red-600 dark:text-red-400">
                        {formatKoboMoney(p.amount_kobo, p.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] text-muted-foreground">
                        {formatAdminDate(p.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPayloadView({
                              title: `Dispute Webhook — ${p.paystack_reference}`,
                              payload: p.disputePayload ?? { note: 'No webhook payload recorded' },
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

          {tab === 'capacity' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                  <th className="py-3.5 px-4">Reference</th>
                  <th className="py-3.5 px-4">Event</th>
                  <th className="py-3.5 px-4">Blocks / Seats</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Net Revenue</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      Loading capacity purchases…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      No capacity block purchases recorded yet.
                    </td>
                  </tr>
                ) : (
                  (items as CapacityItem[]).map((c) => (
                    <tr key={c.id} className="hover:bg-copper/5 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono text-[11px] font-bold text-foreground">
                          {c.paystack_reference}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{c.payer_email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/events?eventId=${c.event_id}`}
                          className="text-copper hover:underline font-medium"
                        >
                          {c.eventName}
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {c.blocks_purchased} block(s) (+{c.seats_added} seats)
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-copper">
                        {formatKoboMoney(c.net_crenelle_revenue_kobo ?? c.amount_kobo, c.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {c.status === 'pending' ? (
                          <Button
                            variant="signal"
                            size="sm"
                            disabled={runningOp === c.id}
                            onClick={() => handleVerifySingle(c.id, 'capacity')}
                          >
                            Verify Now
                          </Button>
                        ) : (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {formatAdminDate(c.paid_at ?? c.created_at)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'settlements' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                  <th className="py-3.5 px-4">Paystack Settlement</th>
                  <th className="py-3.5 px-4">Organizer</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Txns</th>
                  <th className="py-3.5 px-4 text-right">Net Settled</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      Loading settlements…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      No settlement batches recorded yet.
                    </td>
                  </tr>
                ) : (
                  (items as SettlementItem[]).map((s) => (
                    <tr key={s.id} className="hover:bg-copper/5 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono text-[11px] font-bold text-foreground">
                          #{s.paystack_settlement_id}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {s.transfer_reference || 'No bank transfer ref'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/users?userId=${s.organizer_id}`}
                          className="text-copper hover:underline"
                        >
                          {s.organizerEmail}
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                        {s.settlement_date}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                            s.status
                          )}`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{s.transactionCount}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-foreground">
                        ₦{Number(s.total_amount).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openSettlement(s.id)}
                        >
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <AdminPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {/* Refund Dialog */}
      <Dialog open={Boolean(refundTarget)} onOpenChange={(o) => !o && setRefundTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Paystack Refund</DialogTitle>
            <DialogDescription className="font-mono text-[11px]">
              Ref: {refundTarget?.paystack_reference} · Paid{' '}
              {formatKoboMoney(refundTarget?.amount_kobo, refundTarget?.currency)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitRefund} className="space-y-4">
            <div>
              <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                Partial Amount (Major Currency, leave blank for full refund)
              </label>
              <Input
                type="number"
                step="0.01"
                min="1"
                value={refundAmountNaira}
                onChange={(e) => setRefundAmountNaira(e.target.value)}
                placeholder={`Full (${Math.round((refundTarget?.amount_kobo ?? 0) / 100)})`}
              />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                Refund Reason (Required)
              </label>
              <Input
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason recorded on Paystack & audit log..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setRefundTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                disabled={runningOp === refundTarget?.id}
              >
                {runningOp === refundTarget?.id && <Loader2 className="size-3.5 animate-spin" />}
                Confirm Paystack Refund
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dispute JSON Payload Dialog */}
      <Dialog open={Boolean(payloadView)} onOpenChange={(o) => !o && setPayloadView(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{payloadView?.title}</DialogTitle>
          </DialogHeader>
          <pre className="p-4 rounded-xl bg-stone-950 text-stone-100 font-mono text-[11px] overflow-auto max-h-[60vh]">
            {JSON.stringify(payloadView?.payload ?? {}, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>

      {/* Settlement Detail & Resolution Dialog */}
      <Dialog
        open={settlementLoading || Boolean(settlementDetail)}
        onOpenChange={(o) => !o && setSettlementDetail(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Settlement #{settlementDetail?.settlement.paystack_settlement_id ?? '…'}
            </DialogTitle>
            <DialogDescription>
              {settlementDetail
                ? `${settlementDetail.settlement.organizerEmail} · ${settlementDetail.settlement.settlement_date} · ₦${Number(settlementDetail.settlement.total_amount).toLocaleString()}`
                : 'Loading settlement breakdown'}
            </DialogDescription>
          </DialogHeader>

          {settlementLoading || !settlementDetail ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
              Loading settlement transactions…
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-border/40 divide-y divide-border/30 max-h-60 overflow-y-auto text-xs">
                {settlementDetail.transactions.length === 0 ? (
                  <p className="p-4 text-muted-foreground">No matched transactions in batch.</p>
                ) : (
                  settlementDetail.transactions.map((tx) => (
                    <div key={tx.payment_id} className="px-3.5 py-2.5 flex justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-bold truncate">
                          {tx.payments?.paystack_reference ?? tx.payment_id}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {tx.payments?.events?.name ?? ''} · {tx.payments?.payer_email ?? ''}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-foreground shrink-0">
                        ₦{Number(tx.amount_settled).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 rounded-xl border border-border/40 bg-background/50 space-y-3">
                <p className="font-mono text-[10px] uppercase font-bold text-muted-foreground">
                  Reconciliation Resolution
                </p>
                <Input
                  value={resolveReason}
                  onChange={(e) => setResolveReason(e.target.value)}
                  placeholder="Required resolution note..."
                />
                <div className="flex flex-wrap justify-end gap-2">
                  {settlementDetail.settlement.status !== 'MATCHED' && (
                    <Button
                      variant="copper"
                      size="sm"
                      disabled={runningOp === settlementDetail.settlement.id}
                      onClick={() => handleResolveSettlement('MATCHED')}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Mark as MATCHED
                    </Button>
                  )}
                  {settlementDetail.settlement.status !== 'DISCREPANCY' && (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={runningOp === settlementDetail.settlement.id}
                      onClick={() => handleResolveSettlement('DISCREPANCY')}
                    >
                      Flag DISCREPANCY
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
