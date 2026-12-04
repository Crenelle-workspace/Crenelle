import React from 'react'
import { View, Text, StyleSheet, Svg, Rect, Path } from '@react-pdf/renderer'

// ── Crenelle Luxury Editorial PDF Palette ─────────────────────────────────────
export const PDF_COLORS = {
  ink: '#0C0B09',
  lead: '#171512',
  charcoal: '#2F2B25',
  smoke: '#6E6A62',
  ash: '#9E9890',
  border: '#E2DDD4',
  borderSubtle: '#EDE9E1',
  borderDark: '#2F2B25',
  parchment: '#FAF8F4',
  parchmentDeep: '#F2EFE8',
  paper: '#FFFFFF',
  warmWhite: '#F7F5F1',
  cream: '#D9D4CB',
  copper: '#BF8430',
  copperLight: '#D4A050',
  copperTint: '#FBF6EE',
  emerald: '#10B981',
  amber: '#D97706',
  red: '#EF4444',
} as const

// ── Shared Editorial Styles ───────────────────────────────────────────────────
export const pdfStyles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 48,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    backgroundColor: PDF_COLORS.paper,
    color: PDF_COLORS.ink,
  },

  // Light Editorial Masthead (Page 1)
  masthead: {
    backgroundColor: PDF_COLORS.parchment,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderTopWidth: 2.5,
    borderTopColor: PDF_COLORS.copper,
    borderRadius: 2,
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  mastheadTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  brandEyebrow: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.copper,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 2,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.copper,
    backgroundColor: PDF_COLORS.paper,
  },
  statusBadgeText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.copper,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  mastheadTitle: {
    fontFamily: 'Times-Bold',
    fontSize: 22,
    color: PDF_COLORS.ink,
    letterSpacing: -0.2,
    lineHeight: 1.15,
    marginBottom: 4,
  },
  mastheadSubtitle: {
    fontFamily: 'Helvetica',
    fontSize: 8,
    color: PDF_COLORS.smoke,
    lineHeight: 1.35,
    marginBottom: 10,
  },
  metaGrid: {
    flexDirection: 'row',
    borderTopWidth: 0.75,
    borderTopColor: PDF_COLORS.border,
    paddingTop: 10,
    marginTop: 6,
    gap: 12,
  },
  metaCell: {
    flex: 1,
  },
  metaCellLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6,
    color: PDF_COLORS.copper,
    letterSpacing: 1,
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
    backgroundColor: PDF_COLORS.parchment,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderTopWidth: 2,
    borderTopColor: PDF_COLORS.copper,
    borderRadius: 2,
    paddingVertical: 9,
    paddingHorizontal: 14,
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
    color: PDF_COLORS.copper,
  },
  sectionTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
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
    backgroundColor: PDF_COLORS.parchment,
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
    letterSpacing: 0.9,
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
    fontSize: 16,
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
    marginTop: 2,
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

  // Architectural Tables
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
    backgroundColor: PDF_COLORS.parchmentDeep,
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
    color: PDF_COLORS.lead,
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
    backgroundColor: PDF_COLORS.parchment,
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
  tableCellCopper: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.copper,
  },

  // Empty State Callout
  emptyStateBox: {
    backgroundColor: PDF_COLORS.parchment,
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
    left: 32,
    right: 32,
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
    width: 4,
    height: 4,
    borderRadius: 1,
    backgroundColor: PDF_COLORS.copper,
  },
  footerBrand: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
    letterSpacing: 0.9,
  },
  footerPageNum: {
    fontFamily: 'Courier',
    fontSize: 7,
    color: PDF_COLORS.smoke,
  },
})

// ── Vector Crenelle Emblem ────────────────────────────────────────────────────
export function CrenelleMark({ size = 12 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M3 5H8V9H10V5H14V9H16V5H21V19H3V5Z"
        fill={PDF_COLORS.copper}
      />
      <Rect x="7" y="13" width="10" height="2" fill={PDF_COLORS.parchment} />
    </Svg>
  )
}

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
          <CrenelleMark size={12} />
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
        <CrenelleMark size={10} />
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
  color = PDF_COLORS.copper,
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
