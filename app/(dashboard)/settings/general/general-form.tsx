'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Loader2, Globe, Building2, Bell, Info } from 'lucide-react'
import { toast } from 'sonner'
import { fieldCls, labelCls, hintCls } from '@/lib/form-styles'
import { saveOrganizerSettings } from '@/app/actions/general-settings'
import type { OrganizerSettings, DateFormat, ClockFormat } from '@/lib/types'

// ── Timezone list ────────────────────────────────────────────────
const TIMEZONES = [
  { value: 'Africa/Lagos',        label: 'Lagos (WAT, UTC+1)' },
  { value: 'Africa/Accra',        label: 'Accra (GMT, UTC+0)' },
  { value: 'Africa/Nairobi',      label: 'Nairobi (EAT, UTC+3)' },
  { value: 'Africa/Johannesburg', label: 'Johannesburg (SAST, UTC+2)' },
  { value: 'Africa/Cairo',        label: 'Cairo (EET, UTC+2)' },
  { value: 'Europe/London',       label: 'London (GMT/BST)' },
  { value: 'Europe/Paris',        label: 'Paris (CET/CEST)' },
  { value: 'America/New_York',    label: 'New York (EST/EDT)' },
  { value: 'America/Chicago',     label: 'Chicago (CST/CDT)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)' },
  { value: 'Asia/Dubai',          label: 'Dubai (GST, UTC+4)' },
  { value: 'Asia/Kolkata',        label: 'Mumbai / Delhi (IST, UTC+5:30)' },
  { value: 'Asia/Singapore',      label: 'Singapore (SGT, UTC+8)' },
  { value: 'UTC',                 label: 'UTC (Coordinated Universal Time)' },
]

// ── Currency list ────────────────────────────────────────────────
const CURRENCIES = [
  { value: 'NGN', label: 'NGN — Nigerian Naira' },
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'GBP', label: 'GBP — British Pound' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'GHS', label: 'GHS — Ghanaian Cedi' },
  { value: 'KES', label: 'KES — Kenyan Shilling' },
  { value: 'ZAR', label: 'ZAR — South African Rand' },
  { value: 'CAD', label: 'CAD — Canadian Dollar' },
  { value: 'AUD', label: 'AUD — Australian Dollar' },
]

// ── Reusable toggle group ────────────────────────────────────
function ToggleGroup<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="flex flex-wrap gap-px border border-border bg-border rounded-xl overflow-hidden">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={[
            'font-sans text-xs font-medium px-4 py-2.5 transition-colors cursor-pointer',
            value === opt.value
              ? 'bg-copper text-white font-semibold'
              : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
          ].join(' ')}
        >
          {opt.label}
        </button>
      ))}
      {/* Hidden input so FormData picks up the value */}
      <input type="hidden" name={name} value={value} />
    </div>
  )
}

interface Props {
  settings: OrganizerSettings | null
}

export function GeneralSettingsForm({ settings }: Props) {
  // ── State — initialised from DB row or defaults ──────────────
  const [orgName,      setOrgName]      = useState(settings?.org_name ?? '')
  const [timezone,     setTimezone]     = useState(settings?.default_timezone  ?? 'Africa/Lagos')
  const [currency,     setCurrency]     = useState(settings?.default_currency  ?? 'NGN')
  const [dateFormat,   setDateFormat]   = useState<DateFormat>(settings?.date_format  ?? 'DD/MM/YYYY')
  const [clockFormat,  setClockFormat]  = useState<ClockFormat>(settings?.clock_format ?? '12h')
  const [emailFooter,  setEmailFooter]  = useState(settings?.email_footer ?? '')

  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    startTransition(async () => {
      const result = await saveOrganizerSettings(new FormData(form))
      if (result?.error) {
        toast.error(result.error)
      } else {
        toast.success('General settings saved.')
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 animate-fade-up">

      {/* ── 1. Organisation & Branding ── */}
      <section className="border border-border bg-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          <Building2 className="size-4 text-copper" aria-hidden="true" />
          <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
            Organisation &amp; Branding
          </h2>
        </div>
        <div className="px-6 py-6 space-y-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="org-name" className={labelCls}>
              Organisation name
            </label>
            <input
              id="org-name"
              name="org_name"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Acme Events Ltd"
              maxLength={120}
              className={fieldCls}
            />
            <p className={hintCls}>
              Your business or brand name shown on guest emails, reports, and new events.
            </p>
          </div>
        </div>
      </section>

      {/* ── 2. Date, Time & Currency Defaults ── */}
      <section className="border border-border bg-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          <Globe className="size-4 text-copper" aria-hidden="true" />
          <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
            Regional &amp; Display Defaults
          </h2>
        </div>
        <div className="px-6 py-6 space-y-6">

          {/* Timezone */}
          <div className="flex flex-col gap-2">
            <label htmlFor="default-timezone" className={labelCls}>
              Default timezone
            </label>
            <select
              id="default-timezone"
              name="default_timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className={fieldCls}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>{tz.label}</option>
              ))}
            </select>
            <p className={hintCls}>
              Pre-selected when you create new events and used for reminder emails.
            </p>
          </div>

          {/* Currency */}
          <div className="flex flex-col gap-2">
            <label htmlFor="default-currency" className={labelCls}>
              Default display currency
            </label>
            <select
              id="default-currency"
              name="default_currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={fieldCls}
            >
              {CURRENCIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <p className={hintCls}>
              Pre-selected for new events. Note: Paid ticket payouts via Paystack always settle in Nigerian Naira (NGN).
            </p>
          </div>

          {/* Date format */}
          <div className="flex flex-col gap-3">
            <span className={labelCls}>Date format</span>
            <ToggleGroup<DateFormat>
              name="date_format"
              value={dateFormat}
              onChange={setDateFormat}
              options={[
                { value: 'DD/MM/YYYY', label: 'DD / MM / YYYY' },
                { value: 'MM/DD/YYYY', label: 'MM / DD / YYYY' },
                { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
              ]}
            />
            <p className={hintCls}>
              Controls how dates are displayed on tickets and event pages.
            </p>
          </div>

          {/* Clock format */}
          <div className="flex flex-col gap-3">
            <span className={labelCls}>Clock format</span>
            <ToggleGroup<ClockFormat>
              name="clock_format"
              value={clockFormat}
              onChange={setClockFormat}
              options={[
                { value: '12h', label: '12-hour (9:00 AM)' },
                { value: '24h', label: '24-hour (21:00)' },
              ]}
            />
          </div>

        </div>
      </section>

      {/* ── 3. Email Footer ── */}
      <section className="border border-border bg-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          <Bell className="size-4 text-copper" aria-hidden="true" />
          <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-foreground">
            Guest Email Footer
          </h2>
        </div>
        <div className="px-6 py-6 space-y-6">

          {/* Email footer */}
          <div className="flex flex-col gap-2">
            <label htmlFor="email-footer" className={labelCls}>
              Default email footer text
            </label>
            <textarea
              id="email-footer"
              name="email_footer"
              value={emailFooter}
              onChange={(e) => setEmailFooter(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder="e.g. Acme Events Ltd · 12 Marina Street, Lagos · events@acme.com"
              className={[fieldCls, 'resize-y min-h-24'].join(' ')}
            />
            <div className="flex items-start justify-between gap-4">
              <p className={hintCls}>
                Added to the bottom of invitation and reminder emails across your events. To choose the sender name and reply email, visit{' '}
                <Link href="/settings/sender-profiles" className="text-copper font-semibold hover:underline">
                  Email Senders
                </Link>
                .
              </p>
              <span
                className={[
                  'font-mono text-[10px] shrink-0',
                  emailFooter.length > 450 ? 'text-copper' : 'text-muted-foreground/60',
                ].join(' ')}
              >
                {emailFooter.length}/500
              </span>
            </div>
          </div>

        </div>
      </section>

      {/* ── Save button ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 bg-copper hover:bg-copper-dark text-white font-sans text-xs font-bold px-8 py-3.5 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          Save settings
        </button>
        <p className="font-sans text-xs text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 text-copper shrink-0 mt-0.5" aria-hidden="true" />
          <span>Branding and email footer update right away; timezone and currency defaults pre-fill new events.</span>
        </p>
      </div>

    </form>
  )
}
