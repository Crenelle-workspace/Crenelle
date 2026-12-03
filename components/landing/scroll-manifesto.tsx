'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'

const MANIFESTO_TEXT =
  "Hosting people is an art. Door chaos isn’t. Crenelle replaces clunky spreadsheets, weeks-late payouts, and app-store friction with event pages guests admire, passes worth keeping, and gates that move in seconds."

const WORDS = MANIFESTO_TEXT.split(' ')

function ScrubWord({
  word,
  index,
  total,
  progress,
}: {
  word: string
  index: number
  total: number
  progress: MotionValue<number>
}) {
  const start = (index / total) * 0.72
  const end = Math.min(start + 0.14, 0.92)
  const opacity = useTransform(progress, [start, end], [0.22, 1])

  return (
    <motion.span style={{ opacity }} className="inline-block mr-[0.26em] text-foreground">
      {word}
    </motion.span>
  )
}

export function ScrollManifesto() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.85', 'end 0.45'],
  })

  const leftBadgeOpacity = useTransform(scrollYProgress, [0.18, 0.35], [0, 1])
  const rightBadgeOpacity = useTransform(scrollYProgress, [0.45, 0.65], [0, 1])

  return (
    <section
      ref={containerRef}
      className="py-24 sm:py-32 md:py-40 px-6 md:px-12 relative z-10 overflow-hidden"
    >
      <div className="max-w-5xl mx-auto text-center space-y-10 relative">
        <div className="flex items-center justify-center gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper-ink">
            Why Crenelle Exists
          </span>
        </div>

        <p className="font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.16] tracking-[-0.015em]">
          {WORDS.map((word, idx) => (
            <ScrubWord
              key={`${word}-${idx}`}
              word={word}
              index={idx}
              total={WORDS.length}
              progress={scrollYProgress}
            />
          ))}
        </p>

        {/* Playful Callout Pills Positioned Cleanly Below Manifesto */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <motion.span
            style={{ opacity: leftBadgeOpacity }}
            className="inline-flex items-center rounded-full bg-copper text-white px-5 py-2 text-[11px] font-sans font-bold -rotate-2 shadow-lg"
          >
            0% fee on free events
          </motion.span>
          <motion.span
            style={{ opacity: rightBadgeOpacity }}
            className="inline-flex items-center rounded-full bg-card border border-copper/45 text-foreground px-5 py-2 text-[11px] font-sans font-bold rotate-2 shadow-lg"
          >
            No hardware required
          </motion.span>
        </div>
      </div>
    </section>
  )
}
