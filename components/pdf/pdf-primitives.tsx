import React from 'react'
import { View, Text, StyleSheet, Svg, Rect, Image } from '@react-pdf/renderer'
import { CRENELLE_WORDMARK_DATA_URI } from '@/components/pdf/crenelle-wordmark'

// ── Minimalist Black & White Editorial PDF Palette ────────────────────────────
export const PDF_COLORS = {
  ink: '#09090B',          // Pure crisp black
  lead: '#111827',         // Near-black body headings
  smoke: '#4B5563',        // Secondary text
  ash: '#9CA3AF',          // Muted labels / captions
  border: '#E5E7EB',       // Clean hairline borders
  borderSubtle: '#F3F4F6', // Row dividers & tracks
  surfaceSubtle: '#F9FAFB',// Subtle alternating row / callout
  surfaceHeader: '#F3F4F6',// Table header fill
  paper: '#FFFFFF',        // Crisp white page & cards
  emerald: '#10B981',      // Positive / Admitted / Revenue trend
  emeraldTint: '#ECFDF5',  // Subtle green tint
  amber: '#D97706',        // Pending / Caution
  red: '#EF4444',          // Negative / No-Shows / Rejected trend
  redTint: '#FEF2F2',      // Subtle red tint
} as const

// ── Shared Minimalist Editorial Styles ────────────────────────────────────────
export const pdfStyles = StyleSheet.create({
  page: {
    paddingTop: 30,
    paddingBottom: 48,
    paddingHorizontal: 34,
    fontFamily: 'Helvetica',
    backgroundColor: PDF_COLORS.paper,
    color: PDF_COLORS.ink,
  },

  // Minimalist Editorial Masthead (Page 1)
  masthead: {
    backgroundColor: PDF_COLORS.paper,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.border,
    paddingBottom: 12,
    marginBottom: 16,
  },
  mastheadTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    width: 88,
    height: 13,
  },
  wordmarkCompact: {
    width: 74,
    height: 11,
  },
  eyebrowDivider: {
    width: 1,
    height: 10,
    backgroundColor: PDF_COLORS.border,
  },
  brandEyebrow: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 2,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.ink,
    backgroundColor: PDF_COLORS.paper,
  },
  statusBadgeText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.2,
    color: PDF_COLORS.ink,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  mastheadTitle: {
    fontFamily: 'Times-Bold',
    fontSize: 23,
    color: PDF_COLORS.ink,
    letterSpacing: -0.3,
    lineHeight: 1.15,
    marginBottom: 4,
  },
  mastheadSubtitle: {
    fontFamily: 'Helvetica',
    fontSize: 8,
    color: PDF_COLORS.smoke,
    lineHeight: 1.4,
    marginBottom: 10,
  },
  metaGrid: {
    flexDirection: 'row',
    borderTopWidth: 1.5,
    borderTopColor: PDF_COLORS.ink,
    paddingTop: 9,
    marginTop: 6,
    gap: 12,
  },
  metaCell: {
    flex: 1,
  },
  metaCellLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 5.8,
    color: PDF_COLORS.ash,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginBottom: 2.5,
  },
  metaCellValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    color: PDF_COLORS.ink,
    lineHeight: 1.25,
  },

  // Compact Running Header (Page 2+)
  compactHeader: {
    backgroundColor: PDF_COLORS.paper,
    borderBottomWidth: 1.5,
    borderBottomColor: PDF_COLORS.ink,
    paddingBottom: 8,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  compactHeaderTitle: {
    fontFamily: 'Times-Bold',
    fontSize: 10.5,
    color: PDF_COLORS.ink,
  },

  // Numbered Editorial Section Headers
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.ink,
    paddingBottom: 4,
    marginTop: 14,
    marginBottom: 9,
  },
  sectionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionIndex: {
    fontFamily: 'Courier-Bold',
    fontSize: 8,
    color: PDF_COLORS.smoke,
  },
  sectionTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8.5,
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    color: PDF_COLORS.ink,
  },
  sectionSubtext: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.smoke,
  },

  // KPI Scorecard Grid
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: PDF_COLORS.paper,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderTopWidth: 2,
    borderTopColor: PDF_COLORS.ink,
    borderRadius: 2,
    paddingVertical: 9,
    paddingHorizontal: 9,
    justifyContent: 'space-between',
  },
  kpiLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.2,
    textTransform: 'uppercase',
    color: PDF_COLORS.smoke,
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginBottom: 4,
  },
  kpiValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 15.5,
    color: PDF_COLORS.ink,
    letterSpacing: -0.3,
  },
  kpiUnit: {
    fontFamily: 'Helvetica',
    fontSize: 7.5,
    color: PDF_COLORS.smoke,
  },
  kpiSub: {
    fontFamily: 'Helvetica',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
    lineHeight: 1.25,
    marginTop: 3,
  },

  // Two-Column Architectural Layout
  twoCol: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 10,
  },
  col: {
    flex: 1,
  },

  // Minimalist Tables
  table: {
    width: '100%',
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: PDF_COLORS.surfaceHeader,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.ink,
    paddingVertical: 5.5,
    paddingHorizontal: 9,
    alignItems: 'center',
  },
  tableHeaderCell: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    textTransform: 'uppercase',
    color: PDF_COLORS.ink,
    letterSpacing: 0.7,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.borderSubtle,
    paddingVertical: 5,
    paddingHorizontal: 9,
    alignItems: 'center',
  },
  tableRowEven: {
    backgroundColor: PDF_COLORS.paper,
  },
  tableRowOdd: {
    backgroundColor: PDF_COLORS.surfaceSubtle,
  },
  tableCell: {
    fontFamily: 'Helvetica',
    fontSize: 7.5,
    color: PDF_COLORS.lead,
  },
  tableCellBold: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.ink,
  },
  tableCellMuted: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.smoke,
  },
  tableCellEmerald: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.emerald,
  },
  tableCellRed: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.red,
  },

  // Empty State Callout
  emptyStateBox: {
    backgroundColor: PDF_COLORS.surfaceSubtle,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderStyle: 'dashed',
    borderRadius: 2,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.lead,
    marginBottom: 2,
  },
  emptyStateSub: {
    fontFamily: 'Helvetica',
    fontSize: 6.8,
    color: PDF_COLORS.smoke,
    textAlign: 'center',
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 18,
    left: 34,
    right: 34,
    borderTopWidth: 0.75,
    borderTopColor: PDF_COLORS.border,
    paddingTop: 7,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerDot: {
    width: 3.5,
    height: 3.5,
    backgroundColor: PDF_COLORS.ink,
  },
  footerBrand: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.2,
    color: PDF_COLORS.smoke,
    letterSpacing: 0.9,
  },
  footerPageNum: {
    fontFamily: 'Courier',
    fontSize: 7,
    color: PDF_COLORS.smoke,
  },
})

// ── Masthead Header (Page 1) ──────────────────────────────────────────────────
export interface MastheadMetaItem {
  label: string
  value: string
}

export function PdfMasthead({
  eyebrow,
  badge,
  title,
  subtitle,
  metaItems,
}: {
  eyebrow: string
  badge: string
  title: string
  subtitle?: string | null
  metaItems: MastheadMetaItem[]
}) {
  return (
    <View style={pdfStyles.masthead}>
      <View style={pdfStyles.mastheadTopRow}>
        <View style={pdfStyles.brandWrap}>
          <Image src={CRENELLE_WORDMARK_DATA_URI} style={pdfStyles.wordmark} />
          <View style={pdfStyles.eyebrowDivider} />
          <Text style={pdfStyles.brandEyebrow}>{eyebrow}</Text>
        </View>
        <View style={pdfStyles.statusBadge}>
          <Text style={pdfStyles.statusBadgeText}>{badge}</Text>
        </View>
      </View>

      <Text style={pdfStyles.mastheadTitle}>{title}</Text>
      {subtitle ? (
        <Text style={pdfStyles.mastheadSubtitle}>{subtitle}</Text>
      ) : null}

      <View style={pdfStyles.metaGrid}>
        {metaItems.map((item, idx) => (
          <View key={idx} style={pdfStyles.metaCell}>
            <Text style={pdfStyles.metaCellLabel}>{item.label}</Text>
            <Text style={pdfStyles.metaCellValue}>{item.value}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// ── Compact Running Header (Page 2+) ──────────────────────────────────────────
export function PdfCompactHeader({
  eyebrow,
  title,
}: {
  eyebrow: string
  title: string
}) {
  return (
    <View style={pdfStyles.compactHeader}>
      <View style={pdfStyles.brandWrap}>
        <Image src={CRENELLE_WORDMARK_DATA_URI} style={pdfStyles.wordmarkCompact} />
        <View style={pdfStyles.eyebrowDivider} />
        <Text style={pdfStyles.brandEyebrow}>{eyebrow}</Text>
      </View>
      <Text style={pdfStyles.compactHeaderTitle}>{title}</Text>
    </View>
  )
}

// ── Numbered Editorial Section Header ─────────────────────────────────────────
export function PdfSectionHeader({
  index,
  title,
  subtitle,
  marginTop,
}: {
  index: string
  title: string
  subtitle?: string
  marginTop?: number
}) {
  return (
    <View style={[pdfStyles.sectionHeader, marginTop !== undefined ? { marginTop } : {}]}>
      <View style={pdfStyles.sectionTitleWrap}>
        <Text style={pdfStyles.sectionIndex}>{index}</Text>
        <Text style={pdfStyles.sectionTitle}>{title}</Text>
      </View>
      {subtitle ? <Text style={pdfStyles.sectionSubtext}>{subtitle}</Text> : null}
    </View>
  )
}

// ── Vector Progress Bar ───────────────────────────────────────────────────────
export function PdfProgressBar({
  pct,
  color = PDF_COLORS.ink,
  trackColor = PDF_COLORS.borderSubtle,
  height = 4,
}: {
  pct: number
  color?: string
  trackColor?: string
  height?: number
}) {
  const clamped = Math.max(0, Math.min(100, pct))
  const fillWidth = Math.round((clamped / 100) * 200)
  return (
    <Svg
      viewBox="0 0 200 6"
      preserveAspectRatio="none"
      style={{ width: '100%', height }}
    >
      <Rect x="0" y="0" width="200" height="6" rx="1" fill={trackColor} />
      {fillWidth > 0 && (
        <Rect x="0" y="0" width={fillWidth} height="6" rx="1" fill={color} />
      )}
    </Svg>
  )
}

// ── Vector Segmented Stacked Bar ──────────────────────────────────────────────
export interface StackedSegment {
  value: number
  color: string
}

export function PdfStackedBar({
  segments,
  trackColor = PDF_COLORS.borderSubtle,
  height = 6,
}: {
  segments: StackedSegment[]
  trackColor?: string
  height?: number
}) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  let cursor = 0

  return (
    <Svg
      viewBox="0 0 200 6"
      preserveAspectRatio="none"
      style={{ width: '100%', height }}
    >
      <Rect x="0" y="0" width="200" height="6" rx="1" fill={trackColor} />
      {total > 0 &&
        segments.map((seg, i) => {
          const val = Math.max(0, seg.value)
          if (val === 0) return null
          const width = (val / total) * 200
          const x = cursor
          cursor += width
          return (
            <Rect
              key={i}
              x={x}
              y="0"
              width={Math.max(1.5, width)}
              height="6"
              fill={seg.color}
            />
          )
        })}
    </Svg>
  )
}

// ── Document Footer ───────────────────────────────────────────────────────────
export function PdfFooter({ brandText }: { brandText: string }) {
  return (
    <View style={pdfStyles.footer} fixed>
      <View style={pdfStyles.footerBrandWrap}>
        <View style={pdfStyles.footerDot} />
        <Text style={pdfStyles.footerBrand}>{brandText}</Text>
      </View>
      <Text
        style={pdfStyles.footerPageNum}
        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
      />
    </View>
  )
}
