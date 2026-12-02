'use client'

import { useRef } from 'react'
import { motion, useScroll, useSpring } from 'framer-motion'
import { Sliders, Send, QrCode, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Milestone {
  num: string
  title: string
  tagline: string
  desc: string
  icon: React.ComponentType<{ className?: string }>
  tiltClass: string
  align: 'left' | 'right'
}

const MILESTONES: Milestone[] = [
  {
    num: '01',
    title: 'Shape the Experience',
    tagline: 'Under 5 minutes to publish',
    desc: 'Build a shareable showcase page with speaker profiles, schedule timelines, custom registration questions, and tiered tickets.',
    icon: Sliders,
    tiltClass: 'md:-rotate-1',
    align: 'left',
  },
  {
    num: '02',
    title: 'Send Passes Worth Keeping',
    tagline: '6 designer ticket themes',
    desc: 'Dispatch branded invitations from your sender domain with promo codes, tier perks, and automatic waitlist promotion.',
    icon: Send,
    tiltClass: 'md:rotate-1',
    align: 'right',
  },
  {
    num: '03',
    title: 'Glide Guests Through the Gate',
    tagline: 'Zero app installs',
    desc: 'Text a passwordless browser scanner link to co-hosts and ushers—with audio chimes, instant name search, and double-scan blocking.',
    icon: QrCode,
    tiltClass: 'md:-rotate-1',
    align: 'left',
  },
  {
    num: '04',
    title: 'Settle Fast & Debrief',
    tagline: 'T+1 bank payouts + PDFs',
    desc: 'Receive direct Paystack bank settlements across five currencies and export 1-click AI summaries, executive PDFs, and CSV logs.',
    icon: BarChart3,
    tiltClass: 'md:rotate-1',
    align: 'right',
  },
]

export function LifecyclePath() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.78', 'end 0.75'],
  })
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  })

  return (
    <div ref={containerRef} className="relative max-w-6xl mx-auto py-6">
      {/* Desktop Continuous Winding Copper S-Curve Path */}
      <div className="hidden md:block absolute inset-y-8 left-1/2 -translate-x-1/2 w-[520px] pointer-events-none z-0">
        <svg
          viewBox="0 0 520 1000"
          fill="none"
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Faint Muted Guide Track */}
          <path
            d="M 140,40 C 140,180 380,180 380,340 C 380,500 140,500 140,660 C 140,820 380,820 380,960"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Scroll-Drawn Luminous Copper Stroke */}
          <motion.path
            style={{ pathLength: smoothProgress }}
            d="M 140,40 C 140,180 380,180 380,340 C 380,500 140,500 140,660 C 140,820 380,820 380,960"
            stroke="#BF8430"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Endpoint Anchor Nodes */}
          <circle cx="140" cy="40" r="6" fill="#BF8430" />
          <circle cx="380" cy="960" r="6" fill="#D4A050" />
        </svg>
      </div>

      {/* Mobile Left Spine */}
      <div className="md:hidden absolute left-4 top-8 bottom-8 w-0.5 bg-border/60">
        <motion.div
          style={{ scaleY: smoothProgress }}
          className="w-full h-full bg-copper origin-top"
        />
      </div>

      {/* 4 Alternating Editorial Milestones */}
      <div className="space-y-12 md:space-y-24 relative z-10 pl-10 md:pl-0">
        {MILESTONES.map((step) => {
          const Icon = step.icon
          const isLeft = step.align === 'left'

          return (
            <div
              key={step.num}
              className={cn(
                'grid grid-cols-1 md:grid-cols-12 items-center gap-6',
                isLeft ? '' : ''
              )}
            >
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'md:col-span-5',
                  isLeft ? 'md:col-start-1' : 'md:col-start-8'
                )}
              >
                <div
                  className={cn(
                    'rounded-[2rem] border border-border/60 dark:border-white/10 bg-card/85 backdrop-blur-xl p-7 space-y-4 shadow-[0_18px_44px_rgba(12,11,9,0.08)] dark:shadow-none hover:border-copper/50 transition-all duration-300',
                    step.tiltClass
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-copper/15 border border-copper/35 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-copper-ink">
                      <Icon className="w-3.5 h-3.5" />
                      Step {step.num}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {step.tagline}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                    {step.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed font-sans">
                    {step.desc}
                  </p>
                </div>
              </motion.div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
