'use client'

import Link from 'next/link'
import { Sparkles, CheckCircle2, ArrowUpRight } from 'lucide-react'
import { formatKoboAsNGN } from '@/lib/paystack'
import {
  PRO_EVENT_PACK_PRICE_KOBO,
  type FeatureEntitlement,
} from '@/lib/pricing'

interface ProPackCardProps {
  entitlement?: FeatureEntitlement | null
  eventName?: string
}

const PRO_HIGHLIGHTS = [
  'White-label registration & QR passes (branding removed)',
  'Organiser logo & brand colours throughout',
  'Custom event domain & verified custom sending domain',
  'Scheduled campaigns & priority event-day support',
] as const

export function ProPackCard({ entitlement, eventName }: ProPackCardProps) {
  const isProOrEnterprise =
    entitlement === 'pro_event_pack' || entitlement === 'enterprise'

  if (isProOrEnterprise) {
    return (
      <div className="brutalist-card space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-border/40">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-copper">
            EVENT_PLAN // {entitlement === 'enterprise' ? 'ENTERPRISE' : 'PRO_EVENT_PACK'}
          </p>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            ACTIVE
          </span>
        </div>
        <p className="font-sans text-xs text-muted-foreground leading-relaxed">
          This event carries the{' '}
          <span className="font-semibold text-foreground">
            {entitlement === 'enterprise' ? 'Enterprise' : 'Professional Event Pack'}
          </span>{' '}
          entitlement alongside all Crenelle Core capabilities.
        </p>
      </div>
    )
  }

  const subject = encodeURIComponent(
    `Professional Event Pack Early Access${eventName ? ` - ${eventName}` : ''}`
  )

  return (
    <div className="brutalist-card space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/40">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-copper">
          EVENT_PLAN // CRENELLE_CORE
        </p>
        <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
          ALL CORE INCLUDED
        </span>
      </div>

      <p className="font-sans text-xs text-muted-foreground leading-relaxed">
        QR entry passes, browser scanning, guest management, team roles, reminders, and reports are
        all unlocked on this event.
      </p>

      <div className="rounded-xl border border-copper/30 bg-copper/5 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-sans text-xs font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-copper shrink-0" />
            Professional Event Pack
          </span>
          <span className="font-mono text-[10px] font-bold text-copper px-2 py-0.5 rounded-full bg-copper/15 border border-copper/30 shrink-0">
            Coming Soon · {formatKoboAsNGN(PRO_EVENT_PACK_PRICE_KOBO)}/event
          </span>
        </div>

        <ul className="space-y-1.5 text-[11px] text-muted-foreground">
          {PRO_HIGHLIGHTS.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="text-copper font-bold leading-tight">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between pt-2 border-t border-border/40 text-[11px] font-semibold">
          <a
            href={`mailto:support@crenelle.org?subject=${subject}`}
            className="text-copper hover:underline underline-offset-4 inline-flex items-center gap-1"
          >
            Join Early Access
            <ArrowUpRight className="h-3 w-3" />
          </a>
          <Link
            href="/pricing#professional-event-pack"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            See Details
          </Link>
        </div>
      </div>
    </div>
  )
}
