'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  Search,
  Users,
  BadgeCheck,
  Percent,
  Ban,
  MailWarning,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  MailCheck,
  Loader2,
  Copy,
  Check,
  ExternalLink,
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
import {
  AdminPagination,
  formatAdminDate,
  formatKoboMoney,
  statusPillClasses,
} from './admin-ui'

interface UserListItem {
  id: string
  email: string
  fullName: string | null
  orgName: string | null
  isAdmin: boolean
  emailConfirmed: boolean
  banned: boolean
  bannedUntil: string | null
  createdAt: string
  lastSignInAt: string | null
  eventsCount: number
  gmvKobo: number
  payout: {
    subaccountCode: string | null
    bankName: string | null
    accountNumber: string | null
    accountName: string | null
    isVerified: boolean
    platformFeePercent: number
    customFeeOverride: boolean
  } | null
}

interface UsersSummary {
  totalUsers: number
  verifiedPayouts: number
  customFeeOverrides: number
  suspendedCount: number
  unconfirmedCount: number
}

interface UserDossier {
  user: {
    id: string
    email: string
    fullName: string | null
    phone: string | null
    isAdmin: boolean
    emailConfirmed: boolean
    emailConfirmedAt: string | null
    banned: boolean
    bannedUntil: string | null
    createdAt: string
    lastSignInAt: string | null
  }
  organizerSettings: {
    org_name: string | null
    default_timezone: string
    default_currency: string
  } | null
  paymentSettings: {
    paystack_subaccount_code: string | null
    bank_name: string | null
    bank_code: string | null
    account_number: string | null
    account_name: string | null
    is_verified: boolean
    platform_fee_percent: number
    custom_fee_override: boolean
  } | null
  events: Array<{
    id: string
    name: string
    status: string
    event_type: string
    date: string
    venue: string
    pricing_version: string
  }>
  settlements: Array<{
    id: string
    paystack_settlement_id: string
    settlement_date: string
    total_amount: number
    status: string
  }>
  termsAcceptances: Array<{
    id: string
    document: string
    version: string
    accepted_at: string
  }>
  auditLogs: Array<{
    id: string
    admin_email: string
    action: string
    reason: string | null
    created_at: string
  }>
}

const FILTER_OPTIONS = [
  { key: 'all', label: 'All Accounts' },
  { key: 'verified_payout', label: 'Verified Payout' },
  { key: 'unverified', label: 'Unverified Payout' },
  { key: 'custom_fee', label: 'Custom Fee Deal' },
  { key: 'unconfirmed', label: 'Unconfirmed Email' },
  { key: 'banned', label: 'Suspended' },
]

export function UsersConsole() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlUserId = searchParams.get('userId')

  const [users, setUsers] = useState<UserListItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [summary, setSummary] = useState<UsersSummary>({
    totalUsers: 0,
    verifiedPayouts: 0,
    customFeeOverrides: 0,
    suspendedCount: 0,
    unconfirmedCount: 0,
  })
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  // Dossier Dialog
  const [selectedUserId, setSelectedUserId] = useState<string | null>(urlUserId)
  const [dossier, setDossier] = useState<UserDossier | null>(null)
  const [dossierLoading, setDossierLoading] = useState(false)
  const [mutating, setMutating] = useState(false)

  // Account action state
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false)
  const [suspendReason, setSuspendReason] = useState('')

  // Payout / fee override form
  const [feePercent, setFeePercent] = useState('3')
  const [customOverride, setCustomOverride] = useState(false)
  const [isVerified, setIsVerified] = useState(false)
  const [syncPaystack, setSyncPaystack] = useState(true)
  const [feeReason, setFeeReason] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    if (urlUserId) setSelectedUserId(urlUserId)
  }, [urlUserId])

  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        q: debouncedQ,
        filter,
        page: String(page),
        pageSize: String(pageSize),
      })
      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load users')
      const data = await res.json()
      setUsers(data.users ?? [])
      setTotal(data.total ?? 0)
      if (data.summary) setSummary(data.summary)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [debouncedQ, filter, page])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const loadDossier = useCallback(async (userId: string) => {
    setDossierLoading(true)
    setRecoveryLink(null)
    setFeeReason('')
    setSuspendReason('')
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to load user dossier')
      setDossier(data)
      setFeePercent(String(data.paymentSettings?.platform_fee_percent ?? 3))
      setCustomOverride(Boolean(data.paymentSettings?.custom_fee_override))
      setIsVerified(Boolean(data.paymentSettings?.is_verified))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load user details')
      setSelectedUserId(null)
    } finally {
      setDossierLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedUserId) {
      loadDossier(selectedUserId)
    } else {
      setDossier(null)
    }
  }, [selectedUserId, loadDossier])

  const closeDossier = () => {
    setSelectedUserId(null)
    if (urlUserId) router.replace('/admin/users')
  }

  const runUserPatch = async (body: Record<string, unknown>, successMessage: string) => {
    if (!selectedUserId) return
    setMutating(true)
    try {
      const res = await fetch(`/api/admin/users/${selectedUserId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Action failed')
      toast.success(successMessage)
      await Promise.all([loadDossier(selectedUserId), loadUsers()])
      return data
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
      return null
    } finally {
      setMutating(false)
    }
  }

  const handleConfirmEmail = async () => {
    await runUserPatch({ action: 'confirm_email' }, 'User email marked as confirmed.')
  }

  const handleGenerateRecovery = async () => {
    if (!selectedUserId) return
    setMutating(true)
    try {
      const res = await fetch(`/api/admin/users/${selectedUserId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_recovery_link' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to generate recovery link')
      setRecoveryLink(data.actionLink)
      toast.success('One-time password recovery link generated.')
      await loadDossier(selectedUserId)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate recovery link')
    } finally {
      setMutating(false)
    }
  }

  const handleToggleSuspend = async () => {
    if (!dossier) return
    const trimmed = suspendReason.trim()
    if (trimmed.length < 3) {
      toast.error('Please enter a reason (min 3 characters).')
      return
    }
    const action = dossier.user.banned ? 'unsuspend' : 'suspend'
    const res = await runUserPatch(
      { action, reason: trimmed },
      action === 'suspend' ? 'User account suspended.' : 'User account unsuspended.'
    )
    if (res) {
      setSuspendDialogOpen(false)
      setSuspendReason('')
    }
  }

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    const pct = Number(feePercent)
    if (!Number.isFinite(pct) || pct < 0 || pct > 50) {
      toast.error('Platform fee % must be between 0 and 50.')
      return
    }
    if (feeReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    const res = await runUserPatch(
      {
        action: 'update_payment_settings',
        platformFeePercent: pct,
        customFeeOverride: customOverride,
        isVerified,
        syncPaystack,
        reason: feeReason.trim(),
      },
      'Organizer fee & verification settings saved.'
    )
    if (res?.paystackSyncError) {
      toast.warning(`DB updated, but Paystack subaccount sync failed: ${res.paystackSyncError}`)
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Accounts', value: summary.totalUsers, icon: Users, tone: 'text-foreground' },
          { label: 'Verified Payouts', value: summary.verifiedPayouts, icon: BadgeCheck, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Custom Fee Deals', value: summary.customFeeOverrides, icon: Percent, tone: 'text-copper' },
          { label: 'Unconfirmed Email', value: summary.unconfirmedCount, icon: MailWarning, tone: 'text-copper' },
          { label: 'Suspended', value: summary.suspendedCount, icon: Ban, tone: 'text-red-600 dark:text-red-400' },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="p-4 rounded-2xl bg-card/40 border border-border/40 flex items-center justify-between"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {card.label}
                </p>
                <p className={`font-display text-2xl font-bold mt-1 tabular-nums ${card.tone}`}>
                  {card.value}
                </p>
              </div>
              <Icon className={`size-4 ${card.tone} opacity-80`} />
            </div>
          )
        })}
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search email, name, org name, subaccount..."
            className="pl-10 rounded-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setFilter(opt.key)
                setPage(1)
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                filter === opt.key
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-card/50 text-muted-foreground border-border/50 hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <Button variant="outline" size="sm" onClick={loadUsers} disabled={loading}>
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl border border-border/40 bg-card/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-100/80 dark:bg-stone-900/60 border-b border-border/50 font-mono text-[10px] uppercase tracking-wider font-bold text-stone-700 dark:text-stone-300">
                <th className="py-3.5 px-4">Account</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Payout & Fee</th>
                <th className="py-3.5 px-4 text-center">Events</th>
                <th className="py-3.5 px-4 text-right">Paid GMV</th>
                <th className="py-3.5 px-4 text-right">Last Sign-in</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
                    Loading accounts…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    No accounts match your current filter.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-copper/5 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{u.email}</span>
                        {u.isAdmin && (
                          <span className="font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-copper/15 text-copper border border-copper/30">
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {u.orgName || u.fullName || u.id.slice(0, 8)}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                            u.banned ? 'suspended' : 'active'
                          )}`}
                        >
                          {u.banned ? 'Suspended' : 'Active'}
                        </span>
                        {!u.emailConfirmed && (
                          <span
                            className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                              'pending'
                            )}`}
                          >
                            Unconfirmed
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {u.payout ? (
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                                u.payout.isVerified ? 'verified' : 'pending'
                              )}`}
                            >
                              {u.payout.isVerified ? 'Verified' : 'Unverified'}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-foreground">
                              {u.payout.platformFeePercent}%
                            </span>
                            {u.payout.customFeeOverride && (
                              <span className="font-mono text-[9px] uppercase text-copper font-bold">
                                Custom
                              </span>
                            )}
                          </div>
                          {u.payout.bankName && (
                            <p className="text-[11px] text-muted-foreground mt-0.5 truncate max-w-44">
                              {u.payout.bankName} · {u.payout.accountNumber}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Not connected</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-semibold text-foreground">
                      {u.eventsCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-foreground">
                      {formatKoboMoney(u.gmvKobo)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-muted-foreground">
                      {formatAdminDate(u.lastSignInAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedUserId(u.id)}
                      >
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AdminPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {/* User Dossier Dialog */}
      <Dialog open={Boolean(selectedUserId)} onOpenChange={(o) => !o && closeDossier()}>
        <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-semibold">
              {dossier?.user.email ?? 'Loading Account Dossier…'}
            </DialogTitle>
            <DialogDescription className="font-mono text-[11px]">
              {dossier ? `User ID: ${dossier.user.id}` : 'Fetching Supabase Auth & Organizer telemetry'}
            </DialogDescription>
          </DialogHeader>

          {dossierLoading || !dossier ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
              Loading user dossier…
            </div>
          ) : (
            <div className="space-y-6">
              {/* Status & Quick Auth Actions */}
              <div className="p-4 rounded-2xl border border-border/40 bg-background/50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dossier.user.isAdmin && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-copper/15 text-copper border border-copper/35">
                        <ShieldCheck className="size-3" />
                        Admin Allowlist
                      </span>
                    )}
                    <span
                      className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                        dossier.user.banned ? 'suspended' : 'active'
                      )}`}
                    >
                      {dossier.user.banned ? 'Suspended' : 'Active'}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                        dossier.user.emailConfirmed ? 'confirmed' : 'pending'
                      )}`}
                    >
                      {dossier.user.emailConfirmed ? 'Email Confirmed' : 'Email Unconfirmed'}
                    </span>
                  </div>

                  <span className="font-mono text-[10px] text-muted-foreground">
                    Joined {formatAdminDate(dossier.user.createdAt, false)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!dossier.user.emailConfirmed && (
                    <Button
                      variant="signal"
                      size="sm"
                      disabled={mutating}
                      onClick={handleConfirmEmail}
                    >
                      <MailCheck className="size-3.5" />
                      Confirm Email
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={mutating}
                    onClick={handleGenerateRecovery}
                  >
                    <KeyRound className="size-3.5 text-copper" />
                    Generate Recovery Link
                  </Button>

                  {!dossier.user.isAdmin && (
                    <Button
                      variant={dossier.user.banned ? 'signal' : 'danger'}
                      size="sm"
                      disabled={mutating}
                      onClick={() => setSuspendDialogOpen(true)}
                    >
                      <Ban className="size-3.5" />
                      {dossier.user.banned ? 'Unsuspend Account' : 'Suspend Account'}
                    </Button>
                  )}
                </div>

                {recoveryLink && (
                  <div className="p-3 rounded-xl border border-copper/35 bg-copper/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-copper">
                        One-Time Recovery Link (handle securely)
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          await navigator.clipboard.writeText(recoveryLink)
                          setCopiedLink(true)
                          setTimeout(() => setCopiedLink(false), 2000)
                        }}
                      >
                        {copiedLink ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                        {copiedLink ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                    <p className="font-mono text-[10px] break-all text-foreground/90 select-all">
                      {recoveryLink}
                    </p>
                  </div>
                )}
              </div>

              {/* Payout Subaccount & Custom Fee Form */}
              <form
                onSubmit={handleSavePaymentSettings}
                className="p-4 rounded-2xl border border-border/40 bg-background/50 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                    Payout Subaccount & Fee Override
                  </h3>
                  {dossier.paymentSettings?.paystack_subaccount_code && (
                    <span className="font-mono text-[10px] text-copper font-bold">
                      {dossier.paymentSettings.paystack_subaccount_code}
                    </span>
                  )}
                </div>

                {dossier.paymentSettings?.bank_name ? (
                  <p className="text-xs text-muted-foreground">
                    Bank: <strong className="text-foreground">{dossier.paymentSettings.bank_name}</strong> ·{' '}
                    {dossier.paymentSettings.account_number} ({dossier.paymentSettings.account_name})
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No bank account connected yet. You can still pre-configure a custom fee override below.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                      Platform Fee (%)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="50"
                      value={feePercent}
                      onChange={(e) => setFeePercent(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customOverride}
                      onChange={(e) => setCustomOverride(e.target.checked)}
                      className="accent-copper"
                    />
                    Custom Fee Override
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isVerified}
                      onChange={(e) => setIsVerified(e.target.checked)}
                      className="accent-copper"
                    />
                    Subaccount Verified
                  </label>
                </div>

                {dossier.paymentSettings?.paystack_subaccount_code && (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncPaystack}
                      onChange={(e) => setSyncPaystack(e.target.checked)}
                      className="accent-copper"
                    />
                    Sync new percentage charge to Paystack subaccount API
                  </label>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={feeReason}
                    onChange={(e) => setFeeReason(e.target.value)}
                    placeholder="Required audit reason (e.g. Enterprise 2% deal approved)..."
                    className="flex-1"
                  />
                  <Button type="submit" variant="copper" size="sm" disabled={mutating}>
                    {mutating && <Loader2 className="size-3.5 animate-spin" />}
                    Save Payout Settings
                  </Button>
                </div>
              </form>

              {/* Owned Events */}
              <div className="space-y-2">
                <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
                  Owned Events ({dossier.events.length})
                </h3>
                {dossier.events.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No events created by this organizer.</p>
                ) : (
                  <div className="rounded-xl border border-border/40 divide-y divide-border/30 max-h-48 overflow-y-auto">
                    {dossier.events.map((ev) => (
                      <div key={ev.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{ev.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {ev.date} · {ev.pricing_version}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClasses(
                              ev.status
                            )}`}
                          >
                            {ev.status}
                          </span>
                          <Link
                            href={`/admin/events?eventId=${ev.id}`}
                            className="text-copper hover:underline inline-flex items-center gap-1 font-mono text-[10px]"
                          >
                            Open <ExternalLink className="size-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Terms & Recent Audit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl border border-border/40 space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                    Terms Acceptances
                  </p>
                  {dossier.termsAcceptances.length === 0 ? (
                    <p className="text-muted-foreground">None logged</p>
                  ) : (
                    dossier.termsAcceptances.map((t) => (
                      <div key={t.id} className="flex justify-between">
                        <span>
                          {t.document} (v{t.version})
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {formatAdminDate(t.accepted_at, false)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-border/40 space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                    Recent Admin Audit
                  </p>
                  {dossier.auditLogs.length === 0 ? (
                    <p className="text-muted-foreground">No prior admin actions</p>
                  ) : (
                    dossier.auditLogs.slice(0, 4).map((a) => (
                      <div key={a.id} className="space-y-0.5">
                        <div className="flex justify-between font-mono text-[10px]">
                          <span className="text-copper font-bold">{a.action}</span>
                          <span className="text-muted-foreground">{formatAdminDate(a.created_at)}</span>
                        </div>
                        {a.reason && <p className="text-[11px] text-muted-foreground truncate">{a.reason}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Suspend / Unsuspend Dialog */}
      <Dialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dossier?.user.banned ? 'Unsuspend Account' : 'Suspend Account'}
            </DialogTitle>
            <DialogDescription>
              {dossier?.user.banned
                ? 'Restore login and workspace access for '
                : 'Ban this user from signing in or refreshing sessions: '}
              <strong className="text-foreground">{dossier?.user.email}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              All moderation actions require an audit reason and are permanently logged.
            </p>
            <div>
              <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1">
                Moderation Reason (Required)
              </label>
              <Input
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Reason for moderation action..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setSuspendDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant={dossier?.user.banned ? 'copper' : 'danger'}
                size="sm"
                disabled={mutating}
                onClick={handleToggleSuspend}
              >
                {mutating && <Loader2 className="size-3.5 animate-spin" />}
                {dossier?.user.banned ? 'Confirm Unsuspend' : 'Confirm Suspend'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
