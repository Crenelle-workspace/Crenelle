'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState, useEffect } from 'react'
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useReducedMotion,
} from 'framer-motion'
import { ArrowRight, Sparkles, ChevronDown } from 'lucide-react'

interface PortalScrollHeroProps {
  user?: unknown
}

const PORTAL_PHOTO =
  'https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1600&q=85'

export function PortalScrollHero({ user }: PortalScrollHeroProps) {
  const heroRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end end'],
  })

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 24,
    restDelta: 0.001,
  })

  // Upper title exits upward as the threshold rises
  const titleOpacity = useTransform(smoothProgress, [0, 0.34], [1, 0])
  const titleY = useTransform(smoothProgress, [0, 0.34], [0, -56])
  const titleScale = useTransform(smoothProgress, [0, 0.34], [1, 1.04])

  // Noble vertical doorway -> full-bleed room clip-path
  const sideInsetStart = isMobile ? 12 : 36
  const topInsetStart = isMobile ? 49 : 46
  const clipPath = useTransform(smoothProgress, (p) => {
    const t = Math.min(Math.max(p / 0.74, 0), 1)
    const ease = 1 - Math.pow(1 - t, 3) // cubic out
    const top = topInsetStart * (1 - ease) + 1.5 * ease
    const side = sideInsetStart * (1 - ease) + 1.5 * ease
    const bottom = 3.5 * (1 - ease) + 1.5 * ease
    const topRad = 999 * (1 - ease) + 28 * ease
    const bottomRad = 20 * (1 - ease) + 28 * ease
    return `inset(${top.toFixed(2)}% ${side.toFixed(2)}% ${bottom.toFixed(2)}% ${side.toFixed(2)}% round ${topRad.toFixed(0)}px ${topRad.toFixed(0)}px ${bottomRad.toFixed(0)}px ${bottomRad.toFixed(0)}px)`
  })

  const photoScale = useTransform(smoothProgress, [0, 0.85], [1.12, 1.0])
  const roomOverlayOpacity = useTransform(smoothProgress, [0.48, 0.78], [0, 1])
  const roomOverlayY = useTransform(smoothProgress, [0.48, 0.78], [28, 0])
  const cueOpacity = useTransform(smoothProgress, [0, 0.16], [1, 0])

  if (prefersReducedMotion) {
    return (
      <section className="pt-32 pb-16 px-6 md:px-12 max-w-7xl mx-auto space-y-12">
        <div className="text-center max-w-4xl mx-auto space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-copper/35 bg-copper/10 px-4 py-1.5 text-[11px] font-sans font-bold uppercase tracking-wider text-copper-ink">
            <Sparkles className="w-3.5 h-3.5" />
            Event Access &amp; Hospitality
          </span>
          <h1 className="font-display text-5xl sm:text-7xl font-semibold leading-[0.95] tracking-tight text-foreground">
            Every great gathering begins at the{' '}
            <em className="italic font-normal text-copper-ink">threshold.</em>
          </h1>
          <p className="text-base text-muted-foreground max-w-xl mx-auto">
            Publish showcase pages, send designer invites, settle tickets in five currencies, and scan guests in from any phone browser.
          </p>
        </div>

        <div className="relative h-[480px] rounded-[28px] overflow-hidden border border-copper/35 bg-[#0C0B09]">
          <Image src={PORTAL_PHOTO} alt="Evening architectural gathering" fill className="object-cover" priority />
          <div className="absolute inset-0 bg-linear-to-t from-[#0C0B09]/95 via-[#0C0B09]/35 to-transparent" />
          <div className="absolute bottom-8 inset-x-8 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <p className="text-sm text-stone-200 max-w-md">
              Built for curators, founders, and live venues across Africa and beyond.
            </p>
            <div className="flex gap-3">
              <Link href={user ? '/home' : '/login'} className="rounded-full bg-white text-[#0C0B09] px-7 py-3.5 text-xs font-bold">
                Create Your Event →
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section id="hero" ref={heroRef} className="relative h-[225vh]">
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col items-center">
        {/* ── Upper Editorial Headline Block (Fades as Portal Opens) ── */}
        <motion.div
          style={{ opacity: titleOpacity, y: titleY, scale: titleScale }}
          className="relative z-10 pt-24 sm:pt-28 md:pt-32 px-6 text-center max-w-5xl mx-auto pointer-events-none"
        >
          <div className="flex justify-center mb-4 sm:mb-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-copper/35 bg-copper/10 px-4 py-1.5 text-[11px] font-sans font-bold tracking-wider uppercase text-copper-ink backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5" />
              Event Access &amp; Hospitality
            </span>
          </div>

          <h1 className="font-display text-[2.85rem] sm:text-7xl lg:text-[5.5rem] font-semibold leading-[0.94] tracking-[-0.025em] text-foreground">
            Every great gathering
            <br />
            begins at the{' '}
            <em className="italic font-normal text-transparent bg-clip-text bg-linear-to-r from-copper via-copper-light to-amber-400">
              threshold.
            </em>
          </h1>
        </motion.div>

        {/* ── Scroll-Expanding Vertical Doorway Portal ── */}
        <motion.div
          style={{ clipPath }}
          className="absolute inset-0 z-20 will-change-[clip-path]"
        >
          <div className="relative w-full h-full bg-[#0C0B09]">
            <motion.div style={{ scale: photoScale }} className="absolute inset-0">
              <Image
                src={PORTAL_PHOTO}
                alt="Evening cultural gathering beneath grand arched windows"
                fill
                sizes="100vw"
                className="object-cover"
                priority
              />
            </motion.div>

            {/* Warm 35mm grade + cinema floor vignette */}
            <div className="absolute inset-0 bg-amber-950/20 mix-blend-multiply" />
            <div className="absolute inset-0 bg-linear-to-t from-[#0C0B09] via-[#0C0B09]/35 to-[#0C0B09]/15" />

            {/* Scroll Prompt at Door Threshold (scroll = 0) */}
            <motion.div
              style={{ opacity: cueOpacity }}
              className="absolute bottom-10 inset-x-0 flex flex-col items-center gap-1.5 text-stone-100 pointer-events-none"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone-200">
                Scroll to step inside
              </span>
              <ChevronDown className="w-4 h-4 text-amber-300 animate-bounce" />
            </motion.div>

            {/* Inside-the-Room Reveal Content (Once Portal Expands) */}
            <motion.div
              style={{ opacity: roomOverlayOpacity, y: roomOverlayY }}
              className="absolute bottom-8 sm:bottom-12 inset-x-6 sm:inset-x-12 md:inset-x-16 z-30 flex flex-col lg:flex-row lg:items-end justify-between gap-6 max-w-7xl mx-auto"
            >
              <div className="space-y-3 max-w-xl text-left">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  DOORS OPEN · LAGOS &amp; WORLDWIDE
                </span>
                <p className="font-display text-2xl sm:text-4xl font-medium text-stone-100 leading-tight">
                  Showcase pages, designer passes, five-currency payouts, and instant browser door scanning.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
                <Link
                  href={user ? '/home' : '/login'}
                  className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-white text-[#0C0B09] font-sans text-xs font-bold px-8 py-4 hover:bg-copper hover:text-white transition-all duration-300 shadow-2xl w-full sm:w-auto"
                >
                  Create Your Event
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center rounded-full border border-white/30 bg-black/45 backdrop-blur-md text-stone-100 font-sans text-xs font-bold px-7 py-4 hover:border-copper hover:text-amber-300 transition-all duration-300 w-full sm:w-auto"
                >
                  Explore Pricing
                </Link>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
