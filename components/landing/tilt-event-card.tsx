'use client'

import Image from 'next/image'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

export type MaskVariant = 'arch' | 'leaf-right' | 'leaf-left' | 'pill-arch'

interface TiltEventCardProps {
  children: React.ReactNode
  imageUrl: string
  imageAlt?: string
  indexLabel?: string
  specTag?: string
  maskVariant?: MaskVariant
  className?: string
}

const MASK_CLASSES: Record<MaskVariant, string> = {
  arch: 'rounded-t-[10rem] rounded-b-[2rem]',
  'leaf-right': 'rounded-[2rem] rounded-tr-[6rem]',
  'leaf-left': 'rounded-[2rem] rounded-bl-[6rem]',
  'pill-arch': 'rounded-[2rem] rounded-tl-[5.5rem] rounded-br-[5.5rem]',
}

export function TiltEventCard({
  children,
  imageUrl,
  imageAlt = 'Editorial event photography',
  indexLabel,
  specTag,
  maskVariant = 'leaf-right',
  className,
}: TiltEventCardProps) {
  const [rotateX, setRotateX] = useState(0)
  const [rotateY, setRotateY] = useState(0)
  const [glareX, setGlareX] = useState(50)
  const [glareY, setGlareY] = useState(50)
  const [isHovered, setIsHovered] = useState(false)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top

    setRotateX(-((mouseY / rect.height) - 0.5) * 6)
    setRotateY(((mouseX / rect.width) - 0.5) * 6)
    setGlareX((mouseX / rect.width) * 100)
    setGlareY((mouseY / rect.height) * 100)
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
    setRotateX(0)
    setRotateY(0)
  }

  return (
    <div
      className="perspective-1000 w-full h-full"
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        animate={{
          rotateX: isHovered ? rotateX : 0,
          rotateY: isHovered ? rotateY : 0,
          scale: isHovered ? 1.01 : 1,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className={cn(
          'relative border border-border/55 dark:border-white/10 hover:border-copper/50 overflow-hidden min-h-88 flex flex-col justify-between p-7 select-none bg-[#0C0B09] shadow-[0_18px_48px_rgba(12,11,9,0.14)] dark:shadow-none transition-colors duration-300 w-full h-full group',
          MASK_CLASSES[maskVariant],
          className
        )}
      >
        {/* Background Real Photography */}
        <div className="absolute inset-0 z-0">
          <Image
            src={imageUrl}
            alt={imageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/95 via-black/55 to-black/15 z-10" />
        </div>

        {/* Subtle Top Metadata Pill (Positioned in each mask's unclipped safe zone) */}
        {(indexLabel || specTag) && (
          <div
            className={cn(
              'relative z-20 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-stone-300',
              maskVariant === 'arch' && 'justify-center pt-2',
              maskVariant === 'leaf-right' && 'justify-start',
              maskVariant === 'leaf-left' && 'justify-between',
              maskVariant === 'pill-arch' && 'justify-end'
            )}
          >
            {maskVariant === 'arch' ? (
              <span className="rounded-full border border-white/20 bg-black/60 backdrop-blur-md px-3.5 py-1 text-stone-200 group-hover:border-copper/60 group-hover:text-amber-300 transition-colors duration-300">
                {indexLabel ? `${indexLabel} · ` : ''}
                {specTag}
              </span>
            ) : (
              <>
                <span className="text-stone-200/85">{indexLabel}</span>
                {specTag && (
                  <span className="rounded-full border border-white/20 bg-black/55 backdrop-blur-md px-3 py-1 text-stone-200 group-hover:border-copper/60 group-hover:text-amber-300 transition-colors duration-300">
                    {specTag}
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* Cursor Glare */}
        {isHovered && (
          <div
            className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle 220px at ${glareX}% ${glareY}%, rgba(212, 160, 80, 0.12), transparent 85%)`,
            }}
          />
        )}

        {/* Card Content Overlaid on Dark Gradient */}
        <div className="relative z-20 text-stone-100 space-y-2 text-left mt-auto pt-20">
          {children}
        </div>
      </motion.div>
    </div>
  )
}
