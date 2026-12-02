'use client'

import Link from 'next/link'
import { motion, MotionConfig } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { SiteHeader } from '@/components/landing/site-header'
import { SiteFooter } from '@/components/landing/site-footer'
import { ArchHeroStage } from '@/components/landing/arch-hero-stage'
import { ScrollManifesto } from '@/components/landing/scroll-manifesto'
import { TiltEventCard } from '@/components/landing/tilt-event-card'
import { EvolvedSuiteBento } from '@/components/landing/evolved-suite-bento'
import { LifecyclePath } from '@/components/landing/lifecycle-path'

interface LandingPageClientProps {
  user: unknown
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.04,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      ease: EDITORIAL_EASE,
    },
  },
}

const FORMAT_PHOTOS = {
  salon:
    'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=1000&q=85',
  rave:
    'https://images.unsplash.com/photo-1574391884720-bbc3740c59d1?auto=format&fit=crop&w=1000&q=85',
  dinner:
    'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1000&q=85',
  workshop:
    'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1000&q=85',
  summit:
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=85',
  social:
    'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1000&q=85',
}

export function LandingPageClient({ user }: LandingPageClientProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-background text-foreground min-h-screen overflow-x-hidden relative selection:bg-copper/30 selection:text-white font-sans">
        {/* Ambient warm copper mesh glows matching /about, /pricing, /faq */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0">
          <div className="absolute -top-[8%] -left-[12%] w-[58vw] max-w-160 h-[58vw] max-h-160 rounded-full bg-copper/9 dark:bg-copper/6 blur-[150px]" />
          <div className="absolute top-[32%] -right-[10%] w-[50vw] max-w-140 h-[50vw] max-h-140 rounded-full bg-amber-500/7 dark:bg-amber-500/4 blur-[140px]" />
          <div className="absolute bottom-[14%] left-[15%] w-[52vw] max-w-150 h-[52vw] max-h-150 rounded-full bg-copper-light/6 dark:bg-copper-light/4 blur-[160px]" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[6rem_6rem] opacity-25 dark:opacity-10" />
        </div>

        {/* ── FLOATING PILL HEADER ── */}
        <SiteHeader user={user} />

        {/* ── KINETIC ARCH PORTAL HERO + CURVED RIBBON ── */}
        <ArchHeroStage user={user} />

        {/* ── SCROLL-SCRUBBED EDITORIAL MANIFESTO ── */}
        <ScrollManifesto />

        {/* ── SCULPTURAL FORMATS GALLERY ── */}
        <section id="showcase" className="py-24 px-6 md:px-12 relative z-10">
          <div className="max-w-7xl mx-auto space-y-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper-ink block">
                  Designed for every gathering
                </span>
                <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.02] tracking-tight text-foreground">
                  Every format.{' '}
                  <em className="italic font-normal text-copper-ink">Effortless control.</em>
                </h2>
              </div>
              <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
                From candlelit dinners and gallery openings to multi-stage summits and late-night concerts.
              </p>
            </div>

            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-80px' }}
              className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full"
            >
              {/* Cell 1: Salons (2 cols) */}
              <motion.div variants={itemVariants} className="md:col-span-2">
                <TiltEventCard
                  imageUrl={FORMAT_PHOTOS.salon}
                  imageAlt="Botanical still life artwork for creative exhibitions"
                  indexLabel="01"
                  specTag="SHOWCASE + TIMED SLOTS"
                  maskVariant="leaf-right"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-rose-300 bg-rose-500/15 border border-rose-400/30 px-3 py-1 rounded-full inline-block">
                    Art &amp; Culture
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Creative Salons &amp; Exhibitions
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-md">
                    Publish editorial showcase pages with artist lineups, curated FAQs, and private guest-list approvals.
                  </p>
                </TiltEventCard>
              </motion.div>

              {/* Cell 2: Concerts (1 col) */}
              <motion.div variants={itemVariants} className="md:col-span-1">
                <TiltEventCard
                  imageUrl={FORMAT_PHOTOS.rave}
                  imageAlt="Crowd inside an industrial warehouse concert under blue and red stage lights"
                  indexLabel="02"
                  specTag="AUDIO CHIME SCAN"
                  maskVariant="arch"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 rounded-full inline-block">
                    Late Night
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Concerts &amp; Live Nights
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Move fast queues with multi-gate counters and atomic double-scan protection.
                  </p>
                </TiltEventCard>
              </motion.div>

              {/* Cell 3: Dinners (1 col) */}
              <motion.div variants={itemVariants} className="md:col-span-1">
                <TiltEventCard
                  imageUrl={FORMAT_PHOTOS.dinner}
                  imageAlt="Long banquet dinner table with glassware and fresh florals"
                  indexLabel="03"
                  specTag="CUSTOM QUESTIONS"
                  maskVariant="leaf-left"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-amber-300 bg-amber-500/15 border border-amber-400/30 px-3 py-1 rounded-full inline-block">
                    Banquets
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Founders&apos; Suppers &amp; Feasts
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Collect dietary preferences at RSVP and send bespoke boarding-pass invites.
                  </p>
                </TiltEventCard>
              </motion.div>

              {/* Cell 4: Workshops (2 cols) */}
              <motion.div variants={itemVariants} className="md:col-span-2">
                <TiltEventCard
                  imageUrl={FORMAT_PHOTOS.workshop}
                  imageAlt="Intimate creative panel discussion surrounded by gallery art and guests"
                  indexLabel="04"
                  specTag="5-CURRENCY PAYSTACK"
                  maskVariant="pill-arch"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-amber-300 bg-copper/20 border border-copper/40 px-3 py-1 rounded-full inline-block">
                    Atelier &amp; Panels
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Workshops &amp; Creative Panels
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-md">
                    Sell seat tiers with promo codes and custom perks, settled directly to your bank account.
                  </p>
                </TiltEventCard>
              </motion.div>

              {/* Cell 5: Summits (2 cols) */}
              <motion.div variants={itemVariants} className="md:col-span-2">
                <TiltEventCard
                  imageUrl={FORMAT_PHOTOS.summit}
                  imageAlt="Engaged audience seated inside a dimly lit keynote conference hall"
                  indexLabel="05"
                  specTag="AGENDA + CO-HOSTS"
                  maskVariant="leaf-right"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-sky-300 bg-sky-500/15 border border-sky-400/30 px-3 py-1 rounded-full inline-block">
                    Conferences
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Technology Summits &amp; Keynotes
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-xl">
                    Coordinate speakers, multi-session agendas, co-host roles, and smart waitlists at scale.
                  </p>
                </TiltEventCard>
              </motion.div>

              {/* Cell 6: Communities (1 col) */}
              <motion.div variants={itemVariants} className="md:col-span-1">
                <TiltEventCard
                  imageUrl={FORMAT_PHOTOS.social}
                  imageAlt="Friends standing arm in arm at golden hour outdoors"
                  indexLabel="06"
                  specTag="0% FREE EVENTS"
                  maskVariant="arch"
                >
                  <span className="font-mono text-[10px] uppercase font-bold tracking-[0.18em] text-amber-300 bg-amber-500/15 border border-amber-400/30 px-3 py-1 rounded-full inline-block">
                    Communities
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-100 leading-snug">
                    Run Clubs &amp; Meetups
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Free community gatherings stay 100% free with unlimited passes and instant check-in.
                  </p>
                </TiltEventCard>
              </motion.div>
            </motion.div>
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

            <EvolvedSuiteBento />
          </div>
        </section>

        {/* ── SCROLL-DRAWN LIFECYCLE PATH ── */}
        <section id="lifecycle" className="py-24 px-6 md:px-12 relative z-10 overflow-hidden">
          <div className="max-w-7xl mx-auto space-y-14">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper-ink block">
                How It Works
              </span>
              <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.02] tracking-tight text-foreground">
                From first invite to final tally.
              </h2>
            </div>

            <LifecyclePath />
          </div>
        </section>

        {/* ── LUMINOUS ARCH HORIZON CLOSING CTA ── */}
        <section className="pt-12 px-4 sm:px-6 md:px-12 relative z-10">
          <div className="max-w-7xl mx-auto rounded-t-[3.5rem] sm:rounded-t-[6rem] border-t border-x border-copper/35 bg-linear-to-b from-copper/14 via-card/45 to-background px-6 py-24 sm:py-32 text-center relative overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-linear-to-b from-copper/12 to-transparent" />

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
                  href={user ? '/home' : '/signup'}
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

        {/* ── FOOTER WITH MONUMENTAL WORDMARK BAND ── */}
        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
