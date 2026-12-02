'use client'

import Image from 'next/image'
import { useState } from 'react'
import {
  Calendar,
  Sparkles,
  Volume2,
  Search,
  ShieldCheck,
  Users,
  FileText,
  Globe2,
  Tag,
  Mail,
} from 'lucide-react'
import { QrMatrix } from '@/components/landing/qr-matrix'
import { InvertedPocketCard } from './inverted-pocket-card'
import { cn } from '@/lib/utils'

const SHOWCASE_BANNER =
  'https://images.unsplash.com/photo-1779374506292-e29be1e83991?auto=format&fit=crop&w=900&q=85'
const GATE_ARRIVAL_PHOTO =
  'https://images.unsplash.com/photo-1695290513904-167cb936e562?auto=format&fit=crop&w=900&q=85'

const SPEAKER_PORTRAITS = [
  {
    name: 'Amaka Okafor',
    src: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=200&q=80',
  },
  {
    name: 'Kofi Mensah',
    src: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  },
  {
    name: 'Tarek Hassan',
    src: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
  },
]

const CURRENCIES = ['NGN', 'USD', 'GHS', 'KES', 'ZAR'] as const

function GlowFrame({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const [pos, setPos] = useState({ x: 0, y: 0, active: false })

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true })
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={cn(
        'relative h-full rounded-[24px] border border-border/55 dark:border-white/10 bg-card p-7 md:p-9 overflow-hidden flex flex-col justify-between transition-colors duration-300 hover:border-copper/45 shadow-[0_14px_40px_rgba(12,11,9,0.05)] dark:shadow-none',
        className
      )}
    >
      {pos.active && (
        <div
          className="pointer-events-none absolute -inset-px z-10 transition-opacity duration-300"
          style={{
            background: `radial-gradient(240px circle at ${pos.x}px ${pos.y}px, rgba(191, 132, 48, 0.12), transparent 78%)`,
          }}
        />
      )}
      {children}
    </div>
  )
}

export function PreviewSuiteBento() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* ── CARD 1 (7 Cols): Rich Event Showcase Pages with Real Speaker Portraits ── */}
      <div className="lg:col-span-7">
        <GlowFrame>
          <div className="space-y-3 max-w-xl relative z-20">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink block">
              PUBLIC SHOWCASE PAGES
            </span>
            <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              Event pages that command the room.
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Publish bespoke event pages complete with speaker lineups, timed agendas, interactive FAQs, custom registration questions, AI summaries, and 1-click calendar sync.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch relative z-20">
            <InvertedPocketCard
              imageUrl={SHOWCASE_BANNER}
              imageAlt="Guests moving through a warm contemporary art fair"
              hoverPassLabel="PREVIEW SHOWCASE"
              pocketBg="var(--card)"
              minHeightClass="min-h-48"
              className="sm:col-span-6"
            >
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-amber-300 block">
                CREATIVE SALON · OCT 24
              </span>
              <p className="font-display text-xl font-semibold text-stone-100 leading-tight">
                Lagos Art &amp; Architecture Week
              </p>
            </InvertedPocketCard>

            <div className="sm:col-span-6 flex flex-col justify-between gap-3">
              <div className="rounded-[20px] border border-border/60 dark:border-white/10 bg-background/75 dark:bg-[#0D0C0A] p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Speakers &amp; Agenda
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-sans font-bold text-copper-ink">
                    <Sparkles className="w-3 h-3" />
                    AI Summary
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center -space-x-2.5 shrink-0">
                    {SPEAKER_PORTRAITS.map((speaker) => (
                      <div
                        key={speaker.name}
                        className="relative w-9 h-9 rounded-full overflow-hidden border-2 border-card"
                      >
                        <Image
                          src={speaker.src}
                          alt={speaker.name}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground font-sans">
                    3 speakers · 4 sessions
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px] font-mono text-muted-foreground">
                  <div className="flex justify-between">
                    <span className="text-foreground font-medium">18:00 · Doors &amp; Reception</span>
                    <span>Hall A</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground font-medium">19:15 · Opening Keynote</span>
                    <span>Main Stage</span>
                  </div>
                </div>
              </div>

              <div className="rounded-full border border-border/60 dark:border-white/10 bg-background/75 dark:bg-[#0D0C0A] px-4 py-2.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-sans font-semibold text-foreground">
                  <Calendar className="w-3.5 h-3.5 text-copper-ink" />
                  Apple, Google &amp; ICS Sync
                </span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                  + FAQ &amp; Forms
                </span>
              </div>
            </div>
          </div>
        </GlowFrame>
      </div>

      {/* ── CARD 2 (5 Cols): Branded Invitations & Cryptographic Passes (Uncoupled from email-templates) ── */}
      <div className="lg:col-span-5">
        <GlowFrame>
          <div className="space-y-3 relative z-20">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink block">
              BRANDED PASSES &amp; OUTBOX
            </span>
            <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              Passes worth keeping.
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Send invitations from your own sender profile across multiple pass styles—complete with promo codes and live delivery tracking.
            </p>
          </div>

          <div className="mt-7 space-y-3.5 relative z-20">
            {/* Timeless Brand-Native Crenelle Pass Preview */}
            <div className="rounded-[20px] border border-copper/45 bg-[#0C0B09] text-stone-100 p-5 flex items-center justify-between gap-4 shadow-xl">
              <div className="space-y-2 min-w-0 text-left">
                <span className="inline-block font-mono text-[9px] uppercase tracking-[0.18em] text-[#D4A050] border border-[#BF8430]/40 bg-[#BF8430]/15 px-2.5 py-0.5 rounded-full font-bold">
                  VIP CREDENTIAL
                </span>
                <h4 className="font-display text-2xl font-semibold leading-tight text-stone-100 truncate">
                  Midnight Vernissage
                </h4>
                <p className="font-mono text-[10px] text-stone-300">
                  VICTORIA ISLAND · ADMIT ONE
                </p>
              </div>
              <div className="p-2 rounded-[14px] border border-[#BF8430]/40 bg-[#171512] shrink-0">
                <QrMatrix
                  value="https://crenelle.org/pass/PREVIEW-VIP"
                  label="Crenelle VIP pass QR matrix"
                  className="w-12 h-12 text-[#D4A050]"
                />
              </div>
            </div>

            <div className="rounded-full border border-border/60 dark:border-white/10 bg-background/75 dark:bg-[#0D0C0A] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] text-muted-foreground truncate">
                <Mail className="w-3.5 h-3.5 text-copper-ink shrink-0" />
                studio@yourbrand.com
              </span>
              <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                ● DELIVERED
              </span>
            </div>
          </div>
        </GlowFrame>
      </div>

      {/* ── CARD 3 (5 Cols): Five Currencies & Direct T+1 Bank Payouts ── */}
      <div className="lg:col-span-5">
        <GlowFrame>
          <div className="space-y-3 relative z-20">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink block">
              PAYMENTS &amp; PAYOUTS
            </span>
            <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              Five currencies. Next-day payouts.
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Accept free RSVPs at 0% forever or sell tiered passes with perks, promo codes, and smart waitlists—settled T+1 via Paystack.
            </p>
          </div>

          <div className="mt-7 space-y-4 relative z-20">
            <div className="flex flex-wrap gap-2">
              {CURRENCIES.map((code, idx) => (
                <span
                  key={code}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 font-mono text-xs font-bold border',
                    idx === 0
                      ? 'bg-copper/15 border-copper/45 text-copper-ink'
                      : 'bg-background/70 dark:bg-[#0D0C0A] border-border/60 text-foreground/85'
                  )}
                >
                  {code}
                </span>
              ))}
            </div>

            <div className="rounded-[20px] border border-border/60 dark:border-white/10 bg-background/75 dark:bg-[#0D0C0A] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-muted-foreground font-sans">
                  <Globe2 className="w-3.5 h-3.5 text-copper-ink" />
                  Direct Bank Settlement
                </span>
                <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  T+1 PAYSTACK
                </span>
              </div>
              <div className="h-px bg-border/50" />
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-muted-foreground font-sans">
                  <Tag className="w-3.5 h-3.5 text-copper-ink" />
                  Promo Codes &amp; Tier Perks
                </span>
                <span className="font-mono text-[11px] font-bold text-foreground">
                  3% FLAT PAID · 0% FREE
                </span>
              </div>
            </div>
          </div>
        </GlowFrame>
      </div>

      {/* ── CARD 4 (7 Cols): Browser Door Scanner, Co-Host Teams & Executive PDFs ── */}
      <div className="lg:col-span-7">
        <GlowFrame>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center h-full relative z-20">
            <div className="md:col-span-7 space-y-5 text-left">
              <div className="space-y-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink block">
                  GATE CONTROL &amp; TEAMS
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
                  Open a link. Own every entrance.
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Share passwordless usher links that open in any phone browser. Verify passes with audio chimes, fuzzy guest search, co-host roles, and 1-click executive PDF reports.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs font-sans">
                {[
                  { icon: ShieldCheck, label: 'Double-scan shield' },
                  { icon: Volume2, label: 'Admit & deny chimes' },
                  { icon: Search, label: 'Instant name search' },
                  { icon: Users, label: 'Co-host permissions' },
                  { icon: FileText, label: 'Executive PDF & CSV' },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-full border border-border/60 dark:border-white/10 bg-background/70 dark:bg-[#0D0C0A] px-3 py-2 text-foreground/90 font-semibold"
                  >
                    <Icon className="w-3.5 h-3.5 text-copper-ink shrink-0" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-5 h-full">
              <InvertedPocketCard
                imageUrl={GATE_ARRIVAL_PHOTO}
                imageAlt="Evening crowd arriving with smartphone passes"
                corner="top-right"
                pocketBg="var(--card)"
                minHeightClass="min-h-64"
                className="h-full"
              >
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  ● ADMITTED · GATE NORTH
                </span>
                <p className="font-display text-2xl font-semibold text-stone-100 leading-tight">
                  Party of 2 · VIP Pass
                </p>
              </InvertedPocketCard>
            </div>
          </div>
        </GlowFrame>
      </div>
    </div>
  )
}
