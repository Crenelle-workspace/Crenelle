'use client'

import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface InvertedPocketCardProps {
  children: React.ReactNode
  imageUrl: string
  imageAlt: string
  indexLabel?: string
  specTag?: string
  hoverPassLabel?: string
  corner?: 'bottom-right' | 'top-right'
  pocketBg?: string
  className?: string
  minHeightClass?: string
}

/**
 * Direction 2: Precision Inverted Corner Pocket Mask.
 * Outer wrapper holds the unclipped pocket cutout above the rounded inner
 * media frame so zero subpixel corner bleed can ever appear in Light Mode.
 */
export function InvertedPocketCard({
  children,
  imageUrl,
  imageAlt,
  indexLabel,
  specTag,
  hoverPassLabel,
  corner = 'bottom-right',
  pocketBg = 'var(--preview-bg)',
  className,
  minHeightClass = 'min-h-[360px]',
}: InvertedPocketCardProps) {
  const isTopRight = corner === 'top-right'

  return (
    <div
      className={cn(
        'relative select-none group transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1',
        minHeightClass,
        className
      )}
    >
      {/* Clipped Rounded Photo & Content Surface */}
      <div
        className={cn(
          'relative rounded-[24px] overflow-hidden bg-[#0C0B09] w-full h-full flex flex-col justify-between',
          minHeightClass
        )}
      >
        {/* Background Photography with Unified Warm 35mm Film Grade */}
        <div className="absolute inset-0 z-0">
          <Image
            src={imageUrl}
            alt={imageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover opacity-90 group-hover:opacity-100 group-hover:scale-[1.04] transition-all duration-700"
          />
          <div className="absolute inset-0 bg-amber-950/20 mix-blend-multiply z-10" />
          <div className="absolute inset-0 bg-linear-to-t from-[#0C0B09]/95 via-[#0C0B09]/45 to-[#0C0B09]/20 z-10" />
        </div>

        {/* Top Row Metadata */}
        {(indexLabel || specTag) && (
          <div
            className={cn(
              'relative z-20 flex items-center justify-between px-7 pt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-stone-200',
              isTopRight && 'pr-24'
            )}
          >
            <span className="text-stone-300">{indexLabel}</span>
            {specTag && (
              <span className="rounded-full border border-white/20 bg-black/50 backdrop-blur-md px-3 py-1 text-stone-200 group-hover:border-copper/60 group-hover:text-amber-300 transition-colors duration-300">
                {specTag}
              </span>
            )}
          </div>
        )}

        {/* Main Content (Explicit Light Text over Dark Overlay per AGENTS.md) */}
        <div
          className={cn(
            'relative z-20 mt-auto p-7 pt-24 text-left space-y-2.5 flex flex-col justify-end h-full',
            !isTopRight && 'pr-24'
          )}
        >
          {children}

          {hoverPassLabel && (
            <div className="pt-2 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
              <span className="inline-flex items-center gap-2 rounded-full border border-copper/45 bg-black/75 backdrop-blur-md px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-copper" />
                {hoverPassLabel}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Precision Double-Concave Inverted Corner Pocket (Unclipped Sibling) ── */}
      {isTopRight ? (
        <div className="absolute -top-[2px] -right-[2px] z-30 pointer-events-none">
          <div
            style={{ backgroundColor: pocketBg }}
            className="relative w-[70px] h-[70px] rounded-bl-[24px] flex items-center justify-center pl-2 pb-2"
          >
            {/* Left concave fillet */}
            <svg
              viewBox="0 0 24 24"
              className="absolute top-[2px] -left-[22px] w-6 h-6"
              aria-hidden="true"
            >
              <path d="M24 0H0C13.255 0 24 10.745 24 24V0Z" fill={pocketBg} />
            </svg>
            {/* Bottom concave fillet */}
            <svg
              viewBox="0 0 24 24"
              className="absolute -bottom-[22px] right-[2px] w-6 h-6"
              aria-hidden="true"
            >
              <path d="M24 0H0C13.255 0 24 10.745 24 24V0Z" fill={pocketBg} />
            </svg>
            <span className="w-11 h-11 rounded-full bg-card border border-border/70 dark:border-white/15 flex items-center justify-center text-foreground group-hover:bg-copper group-hover:border-copper group-hover:text-white transition-all duration-300 shadow-md">
              <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:rotate-45" />
            </span>
          </div>
        </div>
      ) : (
        <div className="absolute -bottom-[2px] -right-[2px] z-30 pointer-events-none">
          <div
            style={{ backgroundColor: pocketBg }}
            className="relative w-[70px] h-[70px] rounded-tl-[24px] flex items-center justify-center pl-2 pt-2"
          >
            {/* Top concave fillet */}
            <svg
              viewBox="0 0 24 24"
              className="absolute -top-[22px] right-[2px] w-6 h-6"
              aria-hidden="true"
            >
              <path d="M24 0v24H0C13.255 24 24 13.255 24 0Z" fill={pocketBg} />
            </svg>
            {/* Left concave fillet */}
            <svg
              viewBox="0 0 24 24"
              className="absolute bottom-[2px] -left-[22px] w-6 h-6"
              aria-hidden="true"
            >
              <path d="M24 0v24H0C13.255 24 24 13.255 24 0Z" fill={pocketBg} />
            </svg>
            <span className="w-11 h-11 rounded-full bg-card border border-border/70 dark:border-white/15 flex items-center justify-center text-foreground group-hover:bg-copper group-hover:border-copper group-hover:text-white transition-all duration-300 shadow-md">
              <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:rotate-45" />
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
