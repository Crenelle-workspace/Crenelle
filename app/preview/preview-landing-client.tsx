'use client'

import Link from 'next/link'
import { MotionConfig } from 'framer-motion'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import { SiteHeader } from '@/components/landing/site-header'
import { SiteFooter } from '@/components/landing/site-footer'
import { PortalScrollHero } from '@/components/landing-preview/portal-scroll-hero'
import { ScrollManifesto } from '@/components/landing/scroll-manifesto'
import { InvertedPocketCard } from '@/components/landing-preview/inverted-pocket-card'
import { PreviewSuiteBento } from '@/components/landing-preview/preview-suite-bento'
import { StickyLifecycle } from '@/components/landing-preview/sticky-lifecycle'

interface PreviewLandingClientProps {
  user: unknown
}

const FORMAT_PHOTOS = {
  salon:
    'https://images.unsplash.com/photo-1779374506292-e29be1e83991?auto=format&fit=crop&w=1000&q=85',
  rave:
    'https://images.unsplash.com/photo-1574391884720-bbc3740c59d1?auto=format&fit=crop&w=1000&q=85',
  dinner:
    'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1000&q=85',
  workshop:
    'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1000&q=85',
  summit:
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1000&q=85',
  social:
    'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1000&q=85',
}

export function PreviewLandingClient({ user }: PreviewLandingClientProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="[--preview-bg:#F6F2EA] dark:[--preview-bg:#0C0B09] bg-(--preview-bg) text-foreground min-h-screen relative selection:bg-copper/30 selection:text-white font-sans">
        {/* Subtle dark-only architectural texture (warm clean paper in Light Mode) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0">
          <div className="hidden dark:block absolute -top-[8%] -left-[10%] w-[52vw] max-w-150 h-[52vw] max-h-150 rounded-full bg-copper/6 blur-[140px]" />
          <div className="hidden dark:block absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[6rem_6rem] opacity-[0.08]" />
        </div>

        {/* ── FLOATING PILL HEADER ── */}
        <SiteHeader user={user} />

        {/* ── DIRECTION 1: WALK-THROUGH THRESHOLD PORTAL HERO ── */}
        <PortalScrollHero user={user} />

        {/* ── SCROLL-SCRUBBED EDITORIAL MANIFESTO ── */}
        <ScrollManifesto />

        {/* ── DIRECTION 2: INVERTED CORNER POCKET FORMATS GRID ── */}
        <section id="showcase" className="py-24 px-6 md:px-12 relative z-10">
          <div className="max-w-7xl mx-auto space-y-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper-ink block">
                  Designed for every gathering
                </span>
                <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.02] tracking-tight text-foreground">
                  Every format. Effortless control.
                </h2>
              </div>
              <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
                From candlelit dinners and gallery openings to multi-stage summits and late-night concerts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
              <div className="md:col-span-2">
                <InvertedPocketCard
                  imageUrl={FORMAT_PHOTOS.salon}
                  imageAlt="Guests moving through a warm contemporary art exhibition"
                  indexLabel="01"
                  specTag="SHOWCASE + TIMED SLOTS"
                  hoverPassLabel="VERNISSAGE PASS · TIMED ENTRY"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-rose-300 bg-rose-500/20 border border-rose-400/35 px-3 py-1 rounded-full inline-block w-fit">
                    Art &amp; Culture
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Creative Salons &amp; Exhibitions
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-md">
                    Publish editorial showcase pages with artist lineups, curated FAQs, and private guest-list approvals.
                  </p>
                </InvertedPocketCard>
              </div>

              <div className="md:col-span-1">
                <InvertedPocketCard
                  imageUrl={FORMAT_PHOTOS.rave}
                  imageAlt="Crowd inside an industrial concert space under stage lights"
                  indexLabel="02"
                  specTag="AUDIO CHIME SCAN"
                  hoverPassLabel="VIP PASS · DOUBLE-SCAN LOCK"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-emerald-300 bg-emerald-500/20 border border-emerald-400/35 px-3 py-1 rounded-full inline-block w-fit">
                    Late Night
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Concerts &amp; Live Nights
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Move fast queues with multi-gate counters and atomic double-scan protection.
                  </p>
                </InvertedPocketCard>
              </div>

              <div className="md:col-span-1">
                <InvertedPocketCard
                  imageUrl={FORMAT_PHOTOS.dinner}
                  imageAlt="Long banquet dinner table with glassware and fresh florals"
                  indexLabel="03"
                  specTag="CUSTOM QUESTIONS"
                  hoverPassLabel="TABLE 04 · DIETARY NOTES"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-amber-300 bg-amber-500/20 border border-amber-400/35 px-3 py-1 rounded-full inline-block w-fit">
                    Banquets
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Founders&apos; Suppers &amp; Feasts
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Collect dietary preferences at RSVP and send bespoke invitations from your own brand.
                  </p>
                </InvertedPocketCard>
              </div>

              <div className="md:col-span-2">
                <InvertedPocketCard
                  imageUrl={FORMAT_PHOTOS.workshop}
                  imageAlt="Intimate creative panel discussion surrounded by gallery art and guests"
                  indexLabel="04"
                  specTag="5-CURRENCY PAYSTACK"
                  hoverPassLabel="ATELIER SEAT · NGN / USD"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-amber-300 bg-copper/25 border border-copper/45 px-3 py-1 rounded-full inline-block w-fit">
                    Atelier &amp; Panels
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Workshops &amp; Creative Panels
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-md">
                    Sell seat tiers with promo codes and custom perks, settled directly to your bank account.
                  </p>
                </InvertedPocketCard>
              </div>

              <div className="md:col-span-2">
                <InvertedPocketCard
                  imageUrl={FORMAT_PHOTOS.summit}
                  imageAlt="Keynote speaker addressing a packed dark conference auditorium"
                  indexLabel="05"
                  specTag="AGENDA + CO-HOSTS"
                  hoverPassLabel="ALL-ACCESS BADGE · MULTI-TRACK"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-sky-300 bg-sky-500/20 border border-sky-400/35 px-3 py-1 rounded-full inline-block w-fit">
                    Conferences
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Technology Summits &amp; Keynotes
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-xl">
                    Coordinate speakers, multi-session agendas, co-host roles, and smart waitlists at scale.
                  </p>
                </InvertedPocketCard>
              </div>

              <div className="md:col-span-1">
                <InvertedPocketCard
                  imageUrl={FORMAT_PHOTOS.social}
                  imageAlt="Friends standing arm in arm at golden hour outdoors"
                  indexLabel="06"
                  specTag="0% FREE EVENTS"
                  hoverPassLabel="COMMUNITY RSVP · 0% FEE"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-amber-300 bg-amber-500/20 border border-amber-400/35 px-3 py-1 rounded-full inline-block w-fit">
                    Communities
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Run Clubs &amp; Meetups
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Free community gatherings stay 100% free with unlimited passes and instant check-in.
                  </p>
                </InvertedPocketCard>
              </div>
            </div>
          </div>
        </section>

        {/* ── EVOLVED PRODUCT SUITE BENTO ── */}
        <section id="features" className="py-24 px-6 md:px-12 relative z-10">
          <div className="max-w-7xl mx-auto space-y-14">
            <div className="max-w-2xl space-y-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper-ink block">
                The Crenelle Suite
              </span>
              <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.02] tracking-tight text-foreground">
                Built for hosts who care about every detail.
              </h2>
            </div>

            <PreviewSuiteBento />
          </div>
        </section>

        {/* ── STICKY 2-COLUMN LIFECYCLE STAGE ── */}
        <section id="lifecycle" className="py-24 px-6 md:px-12 relative z-10">
          <div className="max-w-7xl mx-auto space-y-14">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper-ink block">
                How It Works
              </span>
              <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.02] tracking-tight text-foreground">
                From first invite to final tally.
              </h2>
            </div>

            <StickyLifecycle />
          </div>
        </section>

        {/* ── LUMINOUS ARCH HORIZON CLOSING CTA ── */}
        <section className="pt-12 px-4 sm:px-6 md:px-12 relative z-10">
          <div className="max-w-7xl mx-auto rounded-t-[3.5rem] sm:rounded-t-[6rem] border-t border-x border-copper/35 bg-linear-to-b from-copper/14 via-card/45 to-(--preview-bg) px-6 py-24 sm:py-32 text-center relative overflow-hidden">
            <div className="relative z-10 max-w-3xl mx-auto space-y-7">
              <h2 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold leading-[0.98] tracking-tight text-foreground">
                Host the gathering{' '}
                <span className="italic font-normal text-transparent bg-clip-text bg-linear-to-r from-copper via-copper-light to-amber-400">
                  everyone remembers.
                </span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto leading-relaxed">
                Free forever for free events · 3% flat on paid tickets · Direct T+1 bank payouts across five currencies.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
                <Link
                  href={user ? '/home' : '/login'}
                  className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-foreground text-background font-sans text-xs font-bold px-9 py-4 hover:bg-copper hover:text-white transition-all duration-300 shadow-xl w-full sm:w-auto"
                >
                  Start Hosting for Free
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center rounded-full border border-border/70 bg-background/60 backdrop-blur-md text-foreground font-sans text-xs font-bold px-7 py-4 hover:border-copper/60 hover:text-copper-ink transition-all duration-300 w-full sm:w-auto"
                >
                  Compare Plans
                </Link>
              </div>
            </div>
          </div>
        </section>

        <SiteFooter />

        {/* Subtle Side-by-Side Preview Switcher Pill */}
        <Link
          href="/"
          className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full border border-copper/45 bg-background/85 backdrop-blur-xl px-3.5 py-1.5 font-mono text-[10px] font-semibold text-foreground shadow-xl hover:border-copper hover:text-copper-ink transition-colors"
        >
          <ArrowLeft className="w-3 h-3 text-copper-ink" />
          v3 Preview · Back to /
        </Link>
      </div>
    </MotionConfig>
  )
}
