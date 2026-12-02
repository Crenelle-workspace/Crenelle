'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Sliders,
  Send,
  QrCode,
  BarChart3,
  CheckCircle2,
  Calendar,
  Mail,
  FileText,
  Volume2,
} from 'lucide-react'
import { QrMatrix } from '@/components/landing/qr-matrix'
import { cn } from '@/lib/utils'

interface LifecycleStage {
  num: string
  title: string
  tagline: string
  desc: string
  icon: React.ComponentType<{ className?: string }>
}

const STAGES: LifecycleStage[] = [
  {
    num: '01',
    title: 'Shape the Experience',
    tagline: 'Under 5 minutes to publish',
    desc: 'Build a public showcase page with speaker profiles, schedule timelines, custom registration questions, and multi-tier tickets.',
    icon: Sliders,
  },
  {
    num: '02',
    title: 'Invite & Sell with Brand Control',
    tagline: 'Custom sender + promo codes',
    desc: 'Dispatch branded QR invitations from your own sender identity, run discount codes, and promote waitlisted guests automatically.',
    icon: Send,
  },
  {
    num: '03',
    title: 'Glide Guests Through the Gate',
    tagline: 'Zero app installs',
    desc: 'Send a passwordless browser scanner link to co-hosts and ushers—with audio chimes, instant name search, and atomic double-scan blocking.',
    icon: QrCode,
  },
  {
    num: '04',
    title: 'Settle Fast & Debrief',
    tagline: 'T+1 bank payouts + PDFs',
    desc: 'Receive direct Paystack bank settlements across five currencies and export 1-click AI summaries, executive PDFs, and CSV logs.',
    icon: BarChart3,
  },
]

export function StickyLifecycle() {
  const [activeStage, setActiveStage] = useState(0)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start max-w-7xl mx-auto">
      {/* Left Scrolling Milestone Cards (5 cols) */}
      <div className="lg:col-span-5 space-y-5">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon
          const active = idx === activeStage

          return (
            <motion.button
              key={stage.num}
              type="button"
              onClick={() => setActiveStage(idx)}
              onViewportEnter={() => setActiveStage(idx)}
              viewport={{ amount: 0.6 }}
              className={cn(
                'w-full text-left rounded-[24px] border p-6 md:p-7 transition-all duration-300 cursor-pointer space-y-3',
                active
                  ? 'border-copper/60 bg-card shadow-[0_18px_44px_rgba(12,11,9,0.08)] dark:shadow-none'
                  : 'border-border/50 dark:border-white/10 bg-card/45 hover:border-copper/35 opacity-75 hover:opacity-100'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors',
                    active
                      ? 'bg-copper text-white border-copper'
                      : 'bg-copper/10 text-copper-ink border-copper/30'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  Step {stage.num}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {stage.tagline}
                </span>
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                {stage.title}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed font-sans">
                {stage.desc}
              </p>
            </motion.button>
          )
        })}
      </div>

      {/* Right Sticky Visual Stage (7 cols — zero empty column!) */}
      <div className="lg:col-span-7 lg:sticky lg:top-28">
        <div className="relative rounded-[28px] border border-border/60 dark:border-white/12 bg-card/90 backdrop-blur-xl p-6 sm:p-8 min-h-[420px] flex flex-col justify-between overflow-hidden shadow-[0_24px_64px_rgba(12,11,9,0.08)] dark:shadow-none">
          {/* Top Stage Selector Pills */}
          <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-4">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-copper-ink">
              CRENELLE WORKFLOW · 0{activeStage + 1} / 04
            </span>
            <div className="flex items-center gap-1.5">
              {STAGES.map((s, idx) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  aria-label={`View step ${s.num}`}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-300 cursor-pointer',
                    idx === activeStage ? 'w-7 bg-copper' : 'w-2 bg-border hover:bg-muted-foreground/50'
                  )}
                />
              ))}
            </div>
          </div>

          {/* Stage Visual Canvas */}
          <div className="py-6 flex-1 flex items-center">
            <AnimatePresence mode="wait">
              {activeStage === 0 && (
                <motion.div
                  key="stage0"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="w-full space-y-4"
                >
                  <div className="rounded-[20px] border border-border/60 bg-background/80 dark:bg-[#0C0B09] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-2xl font-semibold text-foreground">
                        Showcase Builder
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-full font-bold">
                        Live URL Ready
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-[14px] border border-border/50 p-3 space-y-1">
                        <span className="font-mono text-[10px] text-muted-foreground uppercase">Speakers</span>
                        <p className="font-sans font-bold text-foreground">Lineup &amp; Bios</p>
                      </div>
                      <div className="rounded-[14px] border border-border/50 p-3 space-y-1">
                        <span className="font-mono text-[10px] text-muted-foreground uppercase">Agenda</span>
                        <p className="font-sans font-bold text-foreground">Timed Schedule</p>
                      </div>
                      <div className="rounded-[14px] border border-border/50 p-3 space-y-1">
                        <span className="font-mono text-[10px] text-muted-foreground uppercase">Questions</span>
                        <p className="font-sans font-bold text-foreground">Dietary &amp; Role</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-copper-ink" />
                      Includes Apple &amp; Google Calendar sync
                    </span>
                    <span className="font-mono text-[11px] text-foreground font-semibold">crenelle.org/register/your-event</span>
                  </div>
                </motion.div>
              )}

              {activeStage === 1 && (
                <motion.div
                  key="stage1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="w-full space-y-4"
                >
                  <div className="rounded-[20px] border border-copper/40 bg-[#0C0B09] text-stone-100 p-6 flex items-center justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[#D4A050]">
                        <Mail className="w-3 h-3" />
                        From: studio@yourbrand.com
                      </span>
                      <h4 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100">
                        You&apos;re on the list.
                      </h4>
                      <p className="font-mono text-[11px] text-stone-300">
                        VIP TABLE 02 · PROMO: FOUNDERS20
                      </p>
                    </div>
                    <div className="p-2.5 rounded-[14px] border border-[#BF8430]/40 bg-[#171512] shrink-0">
                      <QrMatrix
                        value="https://crenelle.org/pass/LIFECYCLE-02"
                        label="Invited guest QR pass"
                        className="w-16 h-16 text-[#D4A050]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                    <span>Waitlist auto-promotion enabled</span>
                    <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      ● Delivered &amp; Tracked
                    </span>
                  </div>
                </motion.div>
              )}

              {activeStage === 2 && (
                <motion.div
                  key="stage2"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="w-full space-y-4"
                >
                  <div className="rounded-[20px] border border-emerald-500/40 bg-[#0C0B09] text-stone-100 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-stone-300">
                        crenelle.org/scan/main-entrance
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-400 font-bold">
                        <Volume2 className="w-3.5 h-3.5" />
                        AUDIO CHIME ON
                      </span>
                    </div>
                    <div className="flex items-center gap-4 rounded-[16px] bg-emerald-950/80 border border-emerald-500/35 p-4">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                      <div className="text-left">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-bold block">
                          ADMITTED · PARTY OF 2
                        </span>
                        <p className="font-display text-2xl font-semibold text-stone-100">
                          Toluwani Adeyemi
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between font-mono text-[10px] text-stone-300">
                        <span>LIVE DOOR COUNT</span>
                        <span>142 / 150 CHECKED IN</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                        <div className="h-full w-[94%] bg-emerald-400 rounded-full" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeStage === 3 && (
                <motion.div
                  key="stage3"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="w-full space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-[20px] border border-border/60 bg-background/80 dark:bg-[#0C0B09] p-5 space-y-1.5 text-left">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block">
                        Direct Payout (T+1)
                      </span>
                      <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
                        ₦8,420,000
                      </p>
                      <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block">
                        Settled via Paystack
                      </span>
                    </div>
                    <div className="rounded-[20px] border border-border/60 bg-background/80 dark:bg-[#0C0B09] p-5 space-y-1.5 text-left">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block">
                        Attendance Rate
                      </span>
                      <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
                        94.6%
                      </p>
                      <span className="font-mono text-[11px] font-bold text-copper-ink block">
                        Peak arrival · 21:00
                      </span>
                    </div>
                  </div>
                  <div className="rounded-full border border-border/60 bg-background/80 dark:bg-[#0C0B09] px-5 py-3 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-sans font-bold text-foreground">
                      <FileText className="w-4 h-4 text-copper-ink" />
                      Executive Summary Report Ready
                    </span>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-copper-ink">
                      PDF · CSV · EXCEL
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
