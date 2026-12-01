'use client'

import { useEffect, useState } from 'react'
import { Loader2, Scale, CalendarClock, ShieldCheck, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatAdminDate, statusPillClasses } from './admin-ui'

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

export function SettingsConsole() {
  const [loading, setLoading] = useState(true)
  const [savingTax, setSavingTax] = useState(false)
  const [savingPricing, setSavingPricing] = useState(false)

  // Tax form
  const [vatPercent, setVatPercent] = useState('7.5')
  const [whtPercent, setWhtPercent] = useState('5')
  const [whtThresholdNaira, setWhtThresholdNaira] = useState('10000')
  const [taxUpdatedAt, setTaxUpdatedAt] = useState<string | null>(null)
  const [taxReason, setTaxReason] = useState('')

  // Pricing form
  const [effectiveAtLocal, setEffectiveAtLocal] = useState('')
  const [isEnforcingV2, setIsEnforcingV2] = useState(true)
  const [pricingUpdatedAt, setPricingUpdatedAt] = useState<string | null>(null)
  const [pricingReason, setPricingReason] = useState('')

  // Allowlist
  const [allowlist, setAllowlist] = useState<string[]>([])

  const loadSettings = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/settings', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to load settings')

      setVatPercent(String(data.tax?.vatPercent ?? 7.5))
      setWhtPercent(String(data.tax?.whtPercent ?? 5))
      setWhtThresholdNaira(String(Math.round((data.tax?.whtThresholdKobo ?? 1000000) / 100)))
      setTaxUpdatedAt(data.tax?.updatedAt ?? null)

      const effIso = data.pricing?.freeSeatLimitEffectiveAt ?? new Date().toISOString()
      setIsEnforcingV2(new Date(effIso).getTime() <= Date.now())
      setEffectiveAtLocal(toDatetimeLocalValue(effIso))
      setPricingUpdatedAt(data.pricing?.updatedAt ?? null)

      setAllowlist(data.allowlist ?? [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSaveTax = async (e: React.FormEvent) => {
    e.preventDefault()
    if (taxReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    setSavingTax(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'tax',
          vatPercent: Number(vatPercent),
          whtPercent: Number(whtPercent),
          whtThresholdNaira: Number(whtThresholdNaira),
          reason: taxReason.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to save tax settings')
      toast.success('Platform tax settings updated.')
      setTaxReason('')
      await loadSettings()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save tax settings')
    } finally {
      setSavingTax(false)
    }
  }

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pricingReason.trim().length < 3) {
      toast.error('Please enter an audit reason (min 3 characters).')
      return
    }
    const parsed = new Date(effectiveAtLocal)
    if (Number.isNaN(parsed.getTime())) {
      toast.error('Please enter a valid effective date and time.')
      return
    }
    setSavingPricing(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'pricing',
          freeSeatLimitEffectiveAt: parsed.toISOString(),
          reason: pricingReason.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to save pricing schedule')
      toast.success('Free-seat rollout schedule updated.')
      setPricingReason('')
      await loadSettings()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save pricing schedule')
    } finally {
      setSavingPricing(false)
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-muted-foreground">
        <Loader2 className="size-5 animate-spin mx-auto mb-2 text-copper" />
        Loading platform settings…
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Tax Rules */}
      <form
        onSubmit={handleSaveTax}
        className="p-6 rounded-3xl border border-border/40 bg-card/40 space-y-5 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Scale className="size-4 text-copper" />
            <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
              Statutory Tax Estimation Rules (`platform_tax_settings`)
            </h2>
          </div>
          {taxUpdatedAt && (
            <span className="font-mono text-[10px] text-muted-foreground">
              Updated {formatAdminDate(taxUpdatedAt)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1.5">
              VAT Rate (%)
            </label>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="50"
              value={vatPercent}
              onChange={(e) => setVatPercent(e.target.value)}
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1.5">
              WHT Rate (%)
            </label>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="50"
              value={whtPercent}
              onChange={(e) => setWhtPercent(e.target.value)}
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1.5">
              WHT Monthly Threshold (₦)
            </label>
            <Input
              type="number"
              step="100"
              min="0"
              value={whtThresholdNaira}
              onChange={(e) => setWhtThresholdNaira(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={taxReason}
            onChange={(e) => setTaxReason(e.target.value)}
            placeholder="Required audit reason for tax config change..."
            className="flex-1"
          />
          <Button type="submit" variant="copper" size="sm" disabled={savingTax}>
            {savingTax ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            Save Tax Rules
          </Button>
        </div>
      </form>

      {/* Pricing Rollout Control */}
      <form
        onSubmit={handleSavePricing}
        className="p-6 rounded-3xl border border-border/40 bg-card/40 space-y-5 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="size-4 text-copper" />
            <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
              Free-Seat Allowance Rollout (`platform_pricing_settings`)
            </h2>
          </div>
          <span
            className={`font-mono text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${statusPillClasses(
              isEnforcingV2 ? 'active' : 'pending'
            )}`}
          >
            {isEnforcingV2 ? 'Active v2_2026 Enforcement (100 seats)' : 'Notice Window (Unlimited)'}
          </span>
        </div>

        <p className="text-xs text-muted-foreground">
          Controls <code className="font-mono text-foreground">free_seat_limit_effective_at</code> without
          redeploying. Events created at or after this timestamp snapshot{' '}
          <code className="font-mono text-foreground">included_free_seats = 100</code>.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="font-mono text-[10px] uppercase text-muted-foreground block mb-1.5">
              Effective Timestamp (Local Time)
            </label>
            <Input
              type="datetime-local"
              value={effectiveAtLocal}
              onChange={(e) => setEffectiveAtLocal(e.target.value)}
            />
          </div>
          {pricingUpdatedAt && (
            <p className="font-mono text-[10px] text-muted-foreground pb-2">
              Last updated: {formatAdminDate(pricingUpdatedAt)}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={pricingReason}
            onChange={(e) => setPricingReason(e.target.value)}
            placeholder="Required audit reason for rollout schedule change..."
            className="flex-1"
          />
          <Button type="submit" variant="copper" size="sm" disabled={savingPricing}>
            {savingPricing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save Rollout Schedule
          </Button>
        </div>
      </form>

      {/* Admin Access Control */}
      <div className="p-6 rounded-3xl border border-border/40 bg-card/40 space-y-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
              Admin Access Allowlist (`ADMIN_EMAILS`)
            </h2>
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">
            {allowlist.length} authorized email(s)
          </span>
        </div>

        <p className="text-xs text-muted-foreground">
          Managed via environment configuration (<code className="font-mono">ADMIN_EMAILS</code>) for
          defense-in-depth outside the database.
        </p>

        <div className="flex flex-wrap gap-2">
          {allowlist.map((email) => (
            <span
              key={email}
              className="font-mono text-xs px-3 py-1 rounded-full bg-copper/10 border border-copper/30 text-copper font-semibold"
            >
              {email}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
