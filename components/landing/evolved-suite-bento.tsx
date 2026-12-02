'use client'

import Image from 'next/image'
import { useState } from 'react'
import { motion } from 'framer-motion'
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
} from 'lucide-react'
import { QrMatrix } from './qr-matrix'
import { cn } from '@/lib/utils'

const SHOWCASE_BANNER =
  'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=900&q=85'
const GATE_ARRIVAL_PHOTO =
  'https://images.unsplash.com/photo-1695290513904-167cb936e562?auto=format&fit=crop&w=900&q=85'

interface PassThemeFinish {
  id: 'boarding_pass' | 'luxe_dark' | 'bold_poster' | 'classic' | 'minimal_mono' | 'horizontal_pass'
  label: string
  subtitle: string
  cardClass: string
  badgeClass: string
  qrBoxClass: string
  qrInkClass: string
  accentHex: string
}

const PASS_FINISHES: PassThemeFinish[] = [
  {
    id: 'luxe_dark',
    label: 'Luxe Gala',
    subtitle: 'Obsidian & Champagne Gold',
    cardClass: 'bg-[#0C0B09] border-[#D4AF37]/60 text-stone-100',
    badgeClass: 'text-[#D4AF37] border-[#D4AF37]/40 bg-[#D4AF37]/10',
    qrBoxClass: 'bg-[#171512] border-[#D4AF37]/40',
    qrInkClass: 'text-[#D4AF37]',
    accentHex: '#D4AF37',
  },
  {
    id: 'boarding_pass',
    label: 'Boarding Pass',
    subtitle: 'Flight Coupon Stub',
    cardClass: 'bg-[#FFFDF9] border-orange-500/50 text-stone-900',
    badgeClass: 'text-orange-700 border-orange-500/40 bg-orange-500/10',
    qrBoxClass: 'bg-white border-stone-300',
    qrInkClass: 'text-stone-900',
    accentHex: '#EA580C',
  },
  {
    id: 'bold_poster',
    label: 'Festival Poster',
    subtitle: 'Electric Neo-Brutalist',
    cardClass: 'bg-[#1E1B4B] border-indigo-400/60 text-stone-100',
    badgeClass: 'text-amber-300 border-amber-300/40 bg-amber-400/15',
    qrBoxClass: 'bg-white border-indigo-300',
    qrInkClass: 'text-indigo-950',
    accentHex: '#818CF8',
  },
  {
    id: 'classic',
    label: 'Classic Copper',
    subtitle: 'Warm Editorial Parchment',
    cardClass: 'bg-[#F5EFE6] border-[#BF8430]/50 text-stone-900',
    badgeClass: 'text-[#8A5F22] border-[#BF8430]/40 bg-[#BF8430]/15',
    qrBoxClass: 'bg-white border-[#BF8430]/40',
    qrInkClass: 'text-stone-900',
    accentHex: '#BF8430',
  },
  {
    id: 'minimal_mono',
    label: 'Minimal Mono',
    subtitle: 'Architectural Gallery',
    cardClass: 'bg-white border-stone-900 text-stone-950',
    badgeClass: 'text-stone-900 border-stone-900/30 bg-stone-100',
    qrBoxClass: 'bg-stone-50 border-stone-300',
    qrInkClass: 'text-stone-950',
    accentHex: '#18181B',
  },
  {
    id: 'horizontal_pass',
    label: 'Horizon Strip',
    subtitle: 'Panoramic Ticket Stub',
    cardClass: 'bg-[#082F49] border-cyan-400/50 text-stone-100',
    badgeClass: 'text-cyan-300 border-cyan-400/40 bg-cyan-400/10',
    qrBoxClass: 'bg-white border-cyan-300',
    qrInkClass: 'text-slate-950',
    accentHex: '#06B6D4',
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
        'relative h-full rounded-[2.25rem] border border-border/55 dark:border-white/10 bg-card/75 backdrop-blur-xl p-7 md:p-9 overflow-hidden flex flex-col justify-between transition-colors duration-300 hover:border-copper/45 shadow-[0_16px_48px_rgba(12,11,9,0.06)] dark:shadow-none',
        className
      )}
    >
      {pos.active && (
        <div
          className="pointer-events-none absolute -inset-px z-10 transition-opacity duration-300"
          style={{
            background: `radial-gradient(240px circle at ${pos.x}px ${pos.y}px, rgba(191, 132, 48, 0.13), transparent 78%)`,
          }}
        />
      )}
      {children}
    </div>
  )
}

export function EvolvedSuiteBento() {
  const [selectedFinish, setSelectedFinish] = useState<PassThemeFinish>(PASS_FINISHES[0])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* ── CARD 1 (7 Cols): Rich Event Showcase Pages ── */}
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
              Every event gets a custom showcase with speakers, agenda timelines, interactive FAQs, custom registration questions, AI-polished summaries, and one-click calendar sync.
            </p>
          </div>

          {/* Sculptural Showcase Composition */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch relative z-20">
            {/* Masked Exhibition Banner */}
            <div className="sm:col-span-6 relative min-h-48 rounded-[1.75rem] rounded-tr-[4.5rem] overflow-hidden border border-border/50 bg-[#0C0B09]">
              <Image
                src={SHOWCASE_BANNER}
                alt="Contemporary art gallery showcase"
                fill
                sizes="(max-width: 768px) 90vw, 320px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/35 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-left space-y-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-amber-300">
                  CREATIVE SALON · OCT 24
                </span>
                <p className="font-display text-xl font-semibold text-stone-100 leading-tight">
                  Architecture &amp; Light Symposium
                </p>
              </div>
            </div>

            {/* Speakers, Agenda & Calendar Stack */}
            <div className="sm:col-span-6 flex flex-col justify-between gap-3">
              <div className="rounded-[1.5rem] border border-border/60 dark:border-white/10 bg-background/70 dark:bg-[#0D0C0A] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Speakers &amp; Agenda
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-sans font-bold text-copper-ink">
                    <Sparkles className="w-3 h-3" />
                    AI Summary
                  </span>
                </div>

                <div className="flex items-center -space-x-2">
                  {[
                    { initials: 'AO', bg: 'bg-copper text-white' },
                    { initials: 'KO', bg: 'bg-stone-800 text-stone-100' },
                    { initials: 'TR', bg: 'bg-amber-700 text-white' },
                  ].map((spk) => (
                    <span
                      key={spk.initials}
                      className={cn(
                        'w-8 h-8 rounded-full border-2 border-card flex items-center justify-center font-sans text-[10px] font-bold',
                        spk.bg
                      )}
                    >
                      {spk.initials}
                    </span>
                  ))}
                  <span className="pl-4 text-xs text-muted-foreground font-sans">
                    3 keynote speakers · 4 sessions
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px] font-mono text-muted-foreground">
                  <div className="flex justify-between">
                    <span className="text-foreground font-medium">18:00 · Doors &amp; Cocktails</span>
                    <span>Gallery Hall</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground font-medium">19:15 · Opening Keynote</span>
                    <span>Main Arch</span>
                  </div>
                </div>
              </div>

              <div className="rounded-full border border-border/60 dark:border-white/10 bg-background/70 dark:bg-[#0D0C0A] px-4 py-2.5 flex items-center justify-between text-xs">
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

      {/* ── CARD 2 (5 Cols): Six Signature Pass & Email Themes ── */}
      <div className="lg:col-span-5">
        <GlowFrame>
          <div className="space-y-3 relative z-20">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink block">
              6 SIGNATURE PASS THEMES
            </span>
            <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              Passes guests keep.
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Send invitations from your own sender identity across six tactile ticket designs, with promo codes and live open tracking.
            </p>
          </div>

          {/* Apple-style Finish Switcher */}
          <div className="mt-6 space-y-4 relative z-20">
            <div className="flex flex-wrap gap-1.5">
              {PASS_FINISHES.map((finish) => {
                const active = selectedFinish.id === finish.id
                return (
                  <button
                    key={finish.id}
                    type="button"
                    onClick={() => setSelectedFinish(finish)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-sans font-bold transition-all duration-200 cursor-pointer border',
                      active
                        ? 'bg-foreground text-background border-foreground shadow-sm'
                        : 'bg-background/60 text-muted-foreground border-border/60 hover:text-foreground hover:border-copper/50'
                    )}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: finish.accentHex }}
                    />
                    {finish.label}
                  </button>
                )
              })}
            </div>

            <motion.div
              key={selectedFinish.id}
              initial={{ opacity: 0.4, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className={cn(
                'rounded-[1.75rem] border p-5 flex items-center justify-between gap-4 shadow-lg',
                selectedFinish.cardClass
              )}
            >
              <div className="space-y-2 min-w-0 text-left">
                <span
                  className={cn(
                    'inline-block font-mono text-[9px] uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full border font-bold',
                    selectedFinish.badgeClass
                  )}
                >
                  {selectedFinish.subtitle}
                </span>
                <h4 className="font-display text-xl font-semibold leading-tight truncate">
                  Midnight Vernissage VIP
                </h4>
                <p className="font-mono text-[10px] opacity-75">
                  GATE 02 · ADMIT ONE · OCT 24
                </p>
              </div>

              <div className={cn('p-2 rounded-[1rem] border shrink-0', selectedFinish.qrBoxClass)}>
                <QrMatrix
                  value={`https://crenelle.org/theme/${selectedFinish.id}`}
                  label={`QR pass in ${selectedFinish.label} style`}
                  className={cn('w-12 h-12', selectedFinish.qrInkClass)}
                />
              </div>
            </motion.div>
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
              Accept free RSVPs at 0% forever or sell multi-tier passes with perks, discount coupons, and smart waitlists—settled T+1 via Paystack.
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
                      : 'bg-background/60 dark:bg-[#0D0C0A] border-border/60 text-foreground/85'
                  )}
                >
                  {code}
                </span>
              ))}
            </div>

            <div className="rounded-[1.75rem] border border-border/60 dark:border-white/10 bg-background/75 dark:bg-[#0D0C0A] p-4 space-y-3">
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
            {/* Left Copy & Capability Chips */}
            <div className="md:col-span-7 space-y-5 text-left">
              <div className="space-y-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink block">
                  GATE CONTROL &amp; TEAMS
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
                  Open a link. Own every entrance.
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Share passwordless usher links that open in any phone browser. Verify passes with instant audio chimes, fuzzy guest search, co-host role permissions, and 1-click executive PDF reports.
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
                    className="flex items-center gap-2 rounded-full border border-border/60 dark:border-white/10 bg-background/60 dark:bg-[#0D0C0A] px-3 py-2 text-foreground/90 font-semibold"
                  >
                    <Icon className="w-3.5 h-3.5 text-copper-ink shrink-0" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Arch-Masked Real Venue Arrival Photo + Live Gate Pill */}
            <div className="md:col-span-5 h-full">
              <div className="relative min-h-64 h-full rounded-t-[8rem] rounded-b-[1.75rem] overflow-hidden border border-copper/35 bg-[#0C0B09] shadow-xl">
                <Image
                  src={GATE_ARRIVAL_PHOTO}
                  alt="Evening crowd arriving with smartphone passes"
                  fill
                  sizes="(max-width: 768px) 90vw, 280px"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/30 to-transparent" />

                <div className="absolute bottom-4 inset-x-4 rounded-[1.25rem] border border-emerald-500/40 bg-black/75 backdrop-blur-md p-3 text-left space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      ● ADMITTED
                    </span>
                    <span className="font-mono text-[10px] text-stone-300">GATE NORTH</span>
                  </div>
                  <p className="font-display text-lg font-semibold text-stone-100 leading-tight">
                    Party of 2 · VIP Pass
                  </p>
                </div>
              </div>
            </div>
          </div>
        </GlowFrame>
      </div>
    </div>
  )
}
