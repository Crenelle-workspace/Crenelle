'use client'

import { useMemo } from 'react'
import QRCode from 'qrcode'

interface QrMatrixProps {
  value: string
  className?: string
  label?: string
}

/**
 * Renders a deterministic, scannable inline SVG QR matrix synchronously
 * without canvas flicker or external image requests.
 */
export function QrMatrix({ value, className, label }: QrMatrixProps) {
  const { size, rects } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' })
    const moduleSize = qr.modules.size
    const filled: Array<{ x: number; y: number }> = []

    for (let y = 0; y < moduleSize; y += 1) {
      for (let x = 0; x < moduleSize; x += 1) {
        if (qr.modules.get(y, x)) {
          filled.push({ x, y })
        }
      }
    }

    return { size: moduleSize, rects: filled }
  }, [value])

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label ?? `QR matrix for ${value}`}
      shapeRendering="crispEdges"
      className={className}
    >
      {rects.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width={1}
          height={1}
          fill="currentColor"
        />
      ))}
    </svg>
  )
}
