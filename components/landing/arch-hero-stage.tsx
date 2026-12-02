'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'

interface ArchHeroStageProps {
  user?: unknown
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const

const PHOTOS = {
  centerArch:
    'https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1200&q=85',
  leftFlank:
    'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=900&q=85',
  rightFlank:
    'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=85',
}

export function ArchHeroStage({ user }: ArchHeroStageProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end start'],
  })

  const centerScale = useTransform(scrollYProgress, [0, 0.65], [0.95, 1.03])
  const leftY = useTransform(scrollYProgress, [0, 0.8], [24, -28])
  const rightY = useTransform(scrollYProgress, [0, 0.8], [40, -18])

  return (
    <section
      id="hero"
      ref={stageRef}
      className="relative pt-28 md:pt-36 pb-0 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        {/* Top Floating Badge */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
          className="flex justify-center mb-7"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-copper/35 bg-copper/10 px-4 py-1.5 text-[11px] font-sans font-bold tracking-wider uppercase text-copper-ink backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5" />
            Built for unforgettable rooms
          </span>
        </motion.div>

        {/* Monumental Centered Headline */}
        <div className="relative max-w-5xl mx-auto text-center">
          <motion.h1
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: EDITORIAL_EASE }}
            className="font-display text-5xl sm:text-7xl lg:text-[6.25rem] font-semibold leading-[0.94] tracking-[-0.025em] text-foreground"
          >
            Every great gathering
            <br />
            begins at the{' '}
            <span className="italic font-normal text-transparent bg-clip-text bg-linear-to-r from-copper via-copper-light to-amber-400">
              threshold.
            </span>
          </motion.h1>
        </div>

        {/* Concise Human Subtitle + Pill CTAs + Flanking Tactile Stickers */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.14, ease: EDITORIAL_EASE }}
          className="relative mt-7 max-w-3xl mx-auto text-center space-y-8"
        >
          {/* Left Floating Sticker (Desktop - positioned in wide air flanking subtitle) */}
          <motion.span
            initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
            animate={{ opacity: 1, scale: 1, rotate: -4 }}
            transition={{ duration: 0.7, delay: 0.35, ease: EDITORIAL_EASE }}
            whileHover={{ rotate: 0, scale: 1.05 }}
            className="hidden lg:inline-flex items-center gap-1.5 absolute -left-12 top-2 rounded-full bg-card/90 border border-border/70 px-4 py-2 text-[11px] font-sans font-bold text-foreground shadow-lg backdrop-blur-md cursor-default"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Zero-app door scan
          </motion.span>

          {/* Right Floating Sticker (Desktop - positioned in wide air flanking subtitle) */}
          <motion.span
            initial={{ opacity: 0, scale: 0.85, rotate: 6 }}
            animate={{ opacity: 1, scale: 1, rotate: 3.5 }}
            transition={{ duration: 0.7, delay: 0.45, ease: EDITORIAL_EASE }}
            whileHover={{ rotate: 0, scale: 1.05 }}
            className="hidden lg:inline-flex items-center gap-1.5 absolute -right-10 top-6 rounded-full bg-copper text-white px-4 py-2 text-[11px] font-sans font-bold shadow-lg cursor-default"
          >
            T+1 Paystack payouts
          </motion.span>

          <p className="max-w-lg mx-auto text-sm sm:text-base text-muted-foreground leading-relaxed font-sans">
            Publish rich event showcases, send designer boarding-pass invites, settle tickets in five currencies, and scan guests in from any phone browser.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href={user ? '/home' : '/signup'}
              className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-foreground text-background font-sans text-xs font-bold px-8 py-4 hover:bg-copper hover:text-white transition-all duration-300 shadow-xl w-full sm:w-auto"
            >
              Create Your Event
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center rounded-full border border-border/70 bg-card/50 backdrop-blur-md text-foreground font-sans text-xs font-bold px-7 py-4 hover:border-copper/60 hover:text-copper-ink transition-all duration-300 w-full sm:w-auto"
            >
              Explore Pricing
            </Link>
          </div>
        </motion.div>

        {/* Scroll-Reactive Sculptural Masked Triptych */}
        <div className="mt-14 md:mt-16 grid grid-cols-1 md:grid-cols-12 gap-6 items-end max-w-6xl mx-auto">
          {/* Left Flank Cutout (Desktop/Tablet) */}
          <motion.div
            style={{ y: leftY }}
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.25, ease: EDITORIAL_EASE }}
            className="hidden md:block md:col-span-3 pb-6"
          >
            <div className="relative h-64 lg:h-72 rounded-[2.25rem] rounded-tl-[6.5rem] overflow-hidden border border-border/50 dark:border-white/12 shadow-2xl bg-[#0C0B09]">
              <Image
                src={PHOTOS.leftFlank}
                alt="Friends toasting wine glasses at an evening gathering"
                fill
                sizes="(max-width: 1024px) 30vw, 280px"
                className="object-cover"
                priority
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-left">
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-amber-300 block">
                  INVITE-ONLY SUPPERS
                </span>
                <p className="font-display text-lg font-semibold text-stone-100 leading-tight mt-0.5">
                  Private Tables &amp; Salons
                </p>
              </div>
            </div>
          </motion.div>

          {/* Center Iconic Crenelle Arch Portal */}
          <motion.div
            style={{ scale: centerScale }}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.95, delay: 0.18, ease: EDITORIAL_EASE }}
            className="md:col-span-6"
          >
            <div className="relative h-[370px] sm:h-[430px] lg:h-[460px] rounded-t-[13rem] rounded-b-[2.25rem] overflow-hidden border border-copper/40 shadow-[0_30px_80px_rgba(12,11,9,0.45)] bg-[#0C0B09]">
              <Image
                src={PHOTOS.centerArch}
                alt="Evening cultural gathering beneath grand arched windows"
                fill
                sizes="(max-width: 768px) 95vw, 560px"
                className="object-cover"
                priority
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/30 to-transparent" />

              {/* Frosted Glass Live Event Pill Inside Arch */}
              <div className="absolute bottom-5 inset-x-5 sm:inset-x-7 rounded-full border border-white/15 bg-black/55 backdrop-blur-xl px-5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <div className="truncate text-left">
                    <p className="text-xs font-sans font-bold text-stone-100 truncate">
                      Lagos Design Week Salon
                    </p>
                    <p className="font-mono text-[10px] text-stone-300 truncate">
                      Victoria Island · Doors Open
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-copper/20 border border-copper/40 px-3 py-1 rounded-full shrink-0">
                  180 Checked In
                </span>
              </div>
            </div>
          </motion.div>

          {/* Right Flank Cutout (Desktop/Tablet) */}
          <motion.div
            style={{ y: rightY }}
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.32, ease: EDITORIAL_EASE }}
            className="hidden md:block md:col-span-3 pb-6"
          >
            <div className="relative h-64 lg:h-72 rounded-[2.25rem] rounded-tr-[6.5rem] overflow-hidden border border-border/50 dark:border-white/12 shadow-2xl bg-[#0C0B09]">
              <Image
                src={PHOTOS.rightFlank}
                alt="Live concert crowd silhouette under warm stage lighting"
                fill
                sizes="(max-width: 1024px) 30vw, 280px"
                className="object-cover"
                priority
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-left">
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-emerald-400 block">
                  MULTI-GATE SCANNING
                </span>
                <p className="font-display text-lg font-semibold text-stone-100 leading-tight mt-0.5">
                  Concerts &amp; Live Nights
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Curved Arched SVG Ribbon Divider ── */}
      <div className="relative w-full -mt-4 md:-mt-8 z-20 select-none pointer-events-none overflow-hidden">
        <svg
          viewBox="0 0 1440 150"
          className="w-full h-24 sm:h-32 md:h-36 block"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <path id="crenelleRibbonPath" d="M -80,120 Q 720,10 1520,120" />
          </defs>
          <path
            d="M -80,120 Q 720,10 1520,120"
            fill="none"
            stroke="#BF8430"
            strokeWidth="54"
          />
          <text
            fill="#F7F5F1"
            fontSize="13"
            fontWeight="700"
            letterSpacing="3.2"
            className="font-sans uppercase"
          >
            <textPath href="#crenelleRibbonPath" startOffset="50%" textAnchor="middle">
              EVENT SHOWCASE PAGES ✦ 6 DESIGNER PASS THEMES ✦ NGN · USD · GHS · KES · ZAR ✦ 1-CLICK BROWSER SCANNER ✦ CO-HOST TEAMS ✦ T+1 BANK PAYOUTS
            </textPath>
          </text>
        </svg>
      </div>
    </section>
  )
}
