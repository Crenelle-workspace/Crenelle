'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  Search,
  RefreshCw,
  Loader2,
  ShieldAlert,
  ExternalLink,
  ScanLine,
  Ticket,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  AdminPagination,
  formatAdminDate,
  formatKoboMoney,
  statusPillClasses,
} from './admin-ui'

interface EventListItem {
  id: string
  organizer_id: string
  organizerEmail: string
  name: string
  date: string
  time: string | null
  venue: string
  status: 'draft' | 'published' | 'live' | 'ended'
  event_type: 'open' | 'closed'
  registration_slug: string | null
  pricing_version: string
  included_free_seats: number | null
  purchased_free_seats: number
  platform_fee_percent: number
  feature_entitlement: string
  currency: string
  activeSeats: number
  activeScannerLinks: number
  gmvKobo: number
}

interface EventDossier {
  event: {
    id: string
    name: string
    status: 'draft' | 'published' | 'live' | 'ended'
    event_type: string
    date: string
    time: string | null
    venue: string
    registration_slug: string | null
    pricing_version: string
    included_free_seats: number | null
    purchased_free_seats: number
    platform_fee_percent: number
    platform_fee_cap_kobo: number | null
    feature_entitlement: 'core' | 'pro_event_pack' | 'enterprise'
    currency: string
  }
  organizer: { id: string; email: string }
  seatUsage: {
    total_access_seats: number
    paid_access_seats: number
    free_access_seats: number
    total_free_allowance: number | null
    remaining_free_seats: number | null
    is_unlimited: boolean
  } | null
  tiers: Array<{
    id: string
    name: string
    price: number
    capacity: number | null
    currency: string
  }>
  scannerLinks: Array<{
    id: string
    label: string
    is_active: boolean
    created_at: string
  }>
  payments: Array<{
    id: string
    paystack_reference: string
    payer_email: string
    amount_kobo: number
    currency: string
    status: string
    created_at: string
  }>
  capacityPurchases: Array<{
    id: string
    paystack_reference: string
    blocks_purchased: number
    seats_added: number
    amount_kobo: number
    status: string
    created_at: string
  }>
  auditLogs: Array<{
    id: string
    admin_email: string
    action: string
    reason: string | null
    created_at: string
  }>
}

export function EventsConsole() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlEventId = searchParams.get('eventId')
  const urlStatus = searchParams.get('status') ?? 'all'
  const urlQ = searchParams.get('q') ?? ''

  const [events, setEvents] = useState<EventListItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20

  const [q, setQ] = useState(urlQ)
  const [debouncedQ, setDebouncedQ] = useState(urlQ)
  const [status, setStatus] = useState(urlStatus)
  const [typeFilter, setTypeFilter] = useState('all')
  const [pricingFilter, setPricingFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  // Dossier state
  const [selectedEventId, setSelectedEventId] = useState<string | null>(urlEventId)
  const [dossier, setDossier] = useState<EventDossier | null>(null)
  const [dossierLoading, setDossierLoading] = useState(false)
  const [mutating, setMutating] = useState(false)

  // Status override form
  const [nextStatus, setNextStatus] = useState<'draft' | 'published' | 'live' | 'ended'>('draft')
  const [statusReason, setStatusReason] = useState('')

  // Capacity & entitlement form
  const [addSeats, setAddSeats] = useState('0')
  const [unlimitedFree, setUnlimitedFree] = useState(false)
  const [includedSeats, setIncludedSeats] = useState('100')
  const [entitlement, setEntitlement] = useState<'core' | 'pro_event_pack' | 'enterprise'>('core')
  const [eventFeePct, setEventFeePct] = useState('3')
  const [capReason, setCapReason] = useState('')

  // Lockdown confirm
  const [lockdownOpen, setLockdownOpen] = useState(false)
  const [lockdownReason, setLockdownReason] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    if (urlEventId) setSelectedEventId(urlEventId)
  }, [urlEventId])

  const loadEvents = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        q: debouncedQ,
        status,
        type: typeFilter,
        pricingVersion: pricingFilter,
        page: String(page),
        pageSize: String(pageSize),
      })
      const res = await fetch(`/api/admin/events?${params.toString()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load events')
      const data = await res.json()
      setEvents(data.events ?? [])
      setTotal(data.total ?? 0)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load events')
    } finally {
      setLoading(false)
    }
  }, [debouncedQ, status, typeFilter, pricingFilter, page])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  const loadDossier = useCallback(async (eventId: string) => {
    setDossierLoading(true)
    setStatusReason('')
    setCapReason('')
    setLockdownReason('')
    try {
      const res = await fetch(`/api/admin/events/${eventId}`, { cache: 'no-store' })
      const data: EventDossier & { error?: string } = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to load event dossier')
      setDossier(data)
      setNextStatus(data.event.status)
      setAddSeats('0')
      setUnlimitedFree(data.event.included_free_seats === null)
      setIncludedSeats(String(data.event.included_free_seats ?? 100))
      setEntitlement(data.event.feature_entitlement ?? 'core')
      setEventFeePct(String(data.event.platform_fee_percent ?? 3))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load event')
      setSelectedEventId(null)
    } finally {
      setDossierLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedEventId) {
      loadDossier(selectedEventId)
    } else {
      setDossier(null)
    }
  }, [selectedEventId, loadDossier])

  const closeDossier = () => {
    setSelectedEventId(null)
    if (urlEventId) router.replace('/admin/events')
  }

  const runEventPatch = async (body: Record<string, unknown>, successMsg: string) => {
    if (!selectedEventId) return false
    setMutating(true)
    try {
      const res = await fetch(`/api/admin/events/${selectedEventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Update failed')
      toast.success(successMsg)
      await Promise.all([loadDossier(selectedEventId), loadEvents()])
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
      return false
    } finally {
      setMutating(false)
    }
  }

  const handleStatusSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (statusReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    await runEventPatch(
      { action: 'update_status', status: nextStatus, reason: statusReason.trim() },
      `Event status updated to ${nextStatus}.`
    )
  }

  const handleCapacitySave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (capReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    const delta = Number.parseInt(addSeats, 10) || 0
    const nextIncluded = unlimitedFree ? null : Math.max(0, Number.parseInt(includedSeats, 10) || 0)
    const feePct = Number(eventFeePct)

    await runEventPatch(
      {
        action: 'adjust_capacity',
        addPurchasedSeats: delta,
        includedFreeSeats: nextIncluded,
        featureEntitlement: entitlement,
        platformFeePercent: Number.isFinite(feePct) ? feePct : undefined,
        reason: capReason.trim(),
      },
      'Event capacity & pricing entitlements updated.'
    )
  }

  const handleLockdown = async () => {
    const reason = lockdownReason.trim() || 'Emergency admin scanner lockdown'
    const ok = await runEventPatch(
      { action: 'lockdown_scanners', reason },
      'All active scanner links deactivated.'
    )
    if (ok) {
      setLockdownOpen(false)
      setLockdownReason('')
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search event name, venue, or slug..."
            className="pl-10 rounded-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
            className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground font-medium focus:outline-none focus:border-copper cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="live">Live</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="ended">Ended</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
            className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground font-medium focus:outline-none focus:border-copper cursor-pointer"
          >
            <option value="all">All Types</option>
            <option value="open">Open Registration</option>
            <option value="closed">Closed / Invite-Only</option>
          </select>

          <select
            value={pricingFilter}
            onChange={(e) => {
              setPricingFilter(e.target.value)
              setPage(1)
            }}
            className="bg-card/60 border border-border/50 rounded-full px-3.5 py-1.5 text-xs text-foreground font-medium focus:outline-none focus:border-copper cursor-pointer"
          >
            <option value="all">All Pricing Versions</option>
            <option value="v2_2026">v2_2026</option>
            <option value="v2_transition">v2_transition</option>
            <option value="legacy_grandfathered">legacy_grandfathered</option>
          </select>

          <Button variant="outline" size="sm" onClick={loadEvents} disabled={loading}>
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Events Table */}
      <div className="rounded-2xl border border-border/40 bg-card/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                <th className="py-3.5 px-4">Event</th>
                <th className="py-3.5 px-4">Organizer</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Pricing & Allowance</th>
                <th className="py-3.5 px-4 text-center">Seats / Scanners</th>
                <th className="py-3.5 px-4 text-right">Paid GMV</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
                    Loading events…
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    No events match your current filters.
                  </td>
                </tr>
              ) : (
                events.map((ev) => {
                  const totalFreeCap =
                    ev.included_free_seats === null
                      ? 'Unlimited'
                      : `${ev.included_free_seats + ev.purchased_free_seats} free`
                  return (
                    <tr key={ev.id} className="hover:bg-copper/5 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-foreground">{ev.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {ev.date} · {ev.venue}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/users?userId=${ev.organizer_id}`}
                          className="text-copper hover:underline text-xs font-medium"
                        >
                          {ev.organizerEmail}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                              ev.status
                            )}`}
                          >
                            {ev.status}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-muted-foreground">
                            {ev.event_type}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-[11px] font-semibold text-foreground">
                          {ev.pricing_version}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {totalFreeCap} · {ev.platform_fee_percent}% fee
                        </p>
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        <span className="font-semibold text-foreground">{ev.activeSeats}</span>
                        <span className="text-muted-foreground"> / {ev.activeScannerLinks} scan</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-foreground">
                        {formatKoboMoney(ev.gmvKobo, ev.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedEventId(ev.id)}
                        >
                          Control
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AdminPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {/* Event Control Dialog */}
      <Dialog open={Boolean(selectedEventId)} onOpenChange={(o) => !o && closeDossier()}>
        <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-semibold">
              {dossier?.event.name ?? 'Loading Event…'}
            </DialogTitle>
            <DialogDescription className="font-mono text-[11px]">
              {dossier
                ? `${dossier.event.venue} · ${dossier.event.date} · Organizer: ${dossier.organizer.email}`
                : 'Loading event telemetry'}
            </DialogDescription>
          </DialogHeader>

          {dossierLoading || !dossier ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
              Loading event control panel…
            </div>
          ) : (
            <div className="space-y-6">
              {/* Public link & Seat Usage Summary */}
              <div className="p-4 rounded-2xl border border-border/40 bg-background/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${statusPillClasses(
                        dossier.event.status
                      )}`}
                    >
                      {dossier.event.status}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      {dossier.event.pricing_version} · {dossier.event.feature_entitlement}
                    </span>
                  </div>

                  {dossier.event.registration_slug && (
                    <a
                      href={`/register/${dossier.event.registration_slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-copper hover:underline"
                    >
                      Public Registration <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>

                {dossier.seatUsage && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/30">
                    <div>
                      <p className="font-mono text-[10px] text-muted-foreground uppercase">Total Seats</p>
                      <p className="font-display text-xl font-bold text-foreground">
                        {dossier.seatUsage.total_access_seats}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-muted-foreground uppercase">Paid Seats</p>
                      <p className="font-display text-xl font-bold text-emerald-600 dark:text-emerald-400">
                        {dossier.seatUsage.paid_access_seats}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-muted-foreground uppercase">Free Seats Used</p>
                      <p className="font-display text-xl font-bold text-copper">
                        {dossier.seatUsage.free_access_seats}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-muted-foreground uppercase">Free Allowance</p>
                      <p className="font-display text-xl font-bold text-foreground">
                        {dossier.seatUsage.is_unlimited
                          ? 'Unlimited'
                          : dossier.seatUsage.total_free_allowance}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Status Override */}
              <form
                onSubmit={handleStatusSave}
                className="p-4 rounded-2xl border border-border/40 bg-background/50 space-y-3"
              >
                <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                  Lifecycle Status Override
                </h3>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as 'draft' | 'published' | 'live' | 'ended')
                    }
                    className="bg-card border border-border/60 rounded-lg px-3 py-2 text-xs text-foreground font-medium"
                  >
                    <option value="draft">draft</option>
                    <option value="published">published</option>
                    <option value="live">live</option>
                    <option value="ended">ended</option>
                  </select>
                  <Input
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Required reason for status override..."
                    className="flex-1"
                  />
                  <Button type="submit" variant="copper" size="sm" disabled={mutating}>
                    {mutating && <Loader2 className="size-3.5 animate-spin" />}
                    Apply Status
                  </Button>
                </div>
              </form>

              {/* Capacity & Pricing Override */}
              <form
                onSubmit={handleCapacitySave}
                className="p-4 rounded-2xl border border-border/40 bg-background/50 space-y-4"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                    Capacity Allowance & Pricing Entitlements
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {[100, 250, 500].map((grant) => (
                      <Button
                        key={grant}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setAddSeats(String((Number.parseInt(addSeats, 10) || 0) + grant))
                        }
                      >
                        <Plus className="size-3" />
                        {grant} seats
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                      Delta Bonus Seats
                    </label>
                    <Input
                      type="number"
                      value={addSeats}
                      onChange={(e) => setAddSeats(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                      Included Free Seats
                    </label>
                    <Input
                      type="number"
                      disabled={unlimitedFree}
                      value={includedSeats}
                      onChange={(e) => setIncludedSeats(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                      Entitlement
                    </label>
                    <select
                      value={entitlement}
                      onChange={(e) =>
                        setEntitlement(
                          e.target.value as 'core' | 'pro_event_pack' | 'enterprise'
                        )
                      }
                      className="w-full h-9 bg-card border border-border/60 rounded-lg px-2.5 text-xs text-foreground"
                    >
                      <option value="core">core</option>
                      <option value="pro_event_pack">pro_event_pack</option>
                      <option value="enterprise">enterprise</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                      Event Fee (%)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="50"
                      value={eventFeePct}
                      onChange={(e) => setEventFeePct(e.target.value)}
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={unlimitedFree}
                    onChange={(e) => setUnlimitedFree(e.target.checked)}
                    className="accent-copper"
                  />
                  Grant Unlimited Free Seats (sets included_free_seats = NULL)
                </label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={capReason}
                    onChange={(e) => setCapReason(e.target.value)}
                    placeholder="Required reason for capacity/pricing adjustment..."
                    className="flex-1"
                  />
                  <Button type="submit" variant="copper" size="sm" disabled={mutating}>
                    Save Adjustments
                  </Button>
                </div>
              </form>

              {/* Emergency Door Lockdown */}
              <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="size-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-sans text-xs font-bold text-foreground">
                      Emergency Door Lockdown
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Active scanner links:{' '}
                      <strong className="text-foreground">
                        {dossier.scannerLinks.filter((s) => s.is_active).length}
                      </strong>{' '}
                      of {dossier.scannerLinks.length} total. Deactivating stops all gate check-ins immediately.
                    </p>
                  </div>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={
                    mutating || dossier.scannerLinks.filter((s) => s.is_active).length === 0
                  }
                  onClick={() => setLockdownOpen(true)}
                >
                  <ScanLine className="size-3.5" />
                  Deactivate All Scanners
                </Button>
              </div>

              {/* Tiers & Recent Payments */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl border border-border/40 space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                    <Ticket className="size-3.5 text-copper" />
                    Ticket Tiers ({dossier.tiers.length})
                  </p>
                  {dossier.tiers.length === 0 ? (
                    <p className="text-muted-foreground">No ticket tiers</p>
                  ) : (
                    dossier.tiers.map((t) => (
                      <div key={t.id} className="flex justify-between">
                        <span className="font-medium text-foreground">{t.name}</span>
                        <span className="font-mono text-muted-foreground">
                          {t.price === 0 ? 'Free' : formatKoboMoney(t.price, t.currency)}
                          {t.capacity ? ` · cap ${t.capacity}` : ''}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-border/40 space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                    Recent Payments ({dossier.payments.length})
                  </p>
                  {dossier.payments.length === 0 ? (
                    <p className="text-muted-foreground">No ticket payments yet</p>
                  ) : (
                    dossier.payments.slice(0, 5).map((p) => (
                      <div key={p.id} className="flex justify-between gap-2">
                        <span className="font-mono text-[10px] truncate">{p.paystack_reference}</span>
                        <span className="font-mono text-[10px] shrink-0">
                          {formatKoboMoney(p.amount_kobo, p.currency)} · {p.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Recent Audit */}
              {dossier.auditLogs.length > 0 && (
                <div className="p-3.5 rounded-xl border border-border/40 space-y-2 text-xs">
                  <p className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                    Recent Admin Audit
                  </p>
                  {dossier.auditLogs.slice(0, 4).map((a) => (
                    <div key={a.id} className="flex justify-between gap-2">
                      <span className="font-mono text-[10px] text-copper font-bold">
                        {a.action}: <span className="font-sans text-foreground font-normal">{a.reason}</span>
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                        {formatAdminDate(a.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={lockdownOpen}
        onOpenChange={setLockdownOpen}
        title="Emergency Scanner Lockdown"
        description="Immediately deactivate every active QR scanner link for this event."
        subject={dossier?.event.name}
        subjectLabel="Target Event"
        body={
          lockdownReason
            ? `Audit reason: ${lockdownReason}`
            : 'Ushers using existing scanner URLs will immediately lose gate access until new links are enabled.'
        }
        confirmLabel="Deactivate All Scanners"
        isPending={mutating}
        onConfirm={handleLockdown}
      />
    </div>
  )
}
