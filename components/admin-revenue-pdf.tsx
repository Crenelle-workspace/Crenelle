import { Document, Page, Text, View, StyleSheet, Svg, Rect, Line } from '@react-pdf/renderer'
import { RevenueStats } from '@/lib/supabase/revenue-stats'
import { COMPANY_LEGAL_NAME } from '@/lib/company'
import {
  PDF_COLORS,
  pdfStyles,
  PdfMasthead,
  PdfSectionHeader,
  PdfProgressBar,
  PdfFooter,
} from '@/components/pdf/pdf-primitives'

export interface AdminRevenuePDFProps {
  stats: RevenueStats
}

const localStyles = StyleSheet.create({
  chartCard: {
    backgroundColor: PDF_COLORS.paper,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderRadius: 2,
    padding: 10,
    marginBottom: 10,
  },
  chartLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  legendGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendSwatch: {
    width: 7,
    height: 7,
    borderRadius: 1,
  },
  legendText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
    letterSpacing: 0.4,
  },
  chartLabelsRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  chartMonthLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
    textAlign: 'center',
    flex: 1,
  },
  disclaimerBox: {
    backgroundColor: PDF_COLORS.surfaceSubtle,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderLeftWidth: 2,
    borderLeftColor: PDF_COLORS.ink,
    borderRadius: 2,
    padding: 9,
    marginTop: 6,
    marginBottom: 12,
  },
  disclaimerTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.8,
    color: PDF_COLORS.ink,
    letterSpacing: 0.8,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  disclaimerText: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.smoke,
    lineHeight: 1.35,
  },
})

function formatMoney(kobo: number, currency: string = 'NGN'): string {
  const major = Math.round(kobo / 100)
  return `${currency} ${major.toLocaleString('en-NG')}`
}

export function AdminRevenueReport({ stats }: AdminRevenuePDFProps) {
  const fromFormatted = new Date(stats.dateRange.from).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const toFormatted = new Date(stats.dateRange.to).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const generatedFormatted = new Date(stats.fetchedAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const rawMaxGmv = Math.max(
    0,
    ...stats.monthlyTrend.map((r) => Math.max(r.gmvKobo, r.platformFeeKobo))
  )
  const maxMonthlyGmv = Math.max(1, rawMaxGmv)

  return (
    <Document title="Crenelle Executive Revenue Report" author="Crenelle Admin">
      <Page size="A4" style={pdfStyles.page}>
        <PdfMasthead
          eyebrow="EXECUTIVE FINANCIAL STATEMENT"
          badge={`${stats.currency} CURRENCY`}
          title="Platform Revenue & Income"
          subtitle="Consolidated gross merchandise volume, platform fee capture, organizer disbursements, and statutory VAT estimates."
          metaItems={[
            { label: 'REPORTING PERIOD', value: `${fromFormatted} – ${toFormatted}` },
            { label: 'GENERATED ON', value: generatedFormatted },
            { label: 'TRANSACTIONS', value: `${stats.totals.transactionCount} Settled` },
            { label: 'SETTLEMENT CURRENCY', value: stats.currency },
          ]}
        />

        {/* Section 01: Executive KPI Cards */}
        <PdfSectionHeader
          index="01"
          title="Financial Performance Overview"
          subtitle="Current Selected Period Summary"
          marginTop={2}
        />

        <View style={pdfStyles.kpiGrid}>
          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.emerald }]}>
            <Text style={pdfStyles.kpiLabel}>GROSS GMV</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={[pdfStyles.kpiValue, { color: PDF_COLORS.emerald, fontSize: 12.5 }]}>
                {formatMoney(stats.totals.gmvKobo, stats.currency)}
              </Text>
            </View>
            <PdfProgressBar
              pct={stats.totals.gmvKobo > 0 ? 100 : 0}
              color={PDF_COLORS.emerald}
              height={3.5}
            />
            <Text style={pdfStyles.kpiSub}>{stats.totals.transactionCount} successful payments</Text>
          </View>

          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.emerald }]}>
            <Text style={pdfStyles.kpiLabel}>NET CRENELLE REVENUE</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={[pdfStyles.kpiValue, { color: PDF_COLORS.emerald, fontSize: 12.5 }]}>
                {formatMoney(stats.totals.netCrenelleRevenueKobo, stats.currency)}
              </Text>
            </View>
            <PdfProgressBar
              pct={
                stats.totals.gmvKobo > 0
                  ? Math.min(
                      100,
                      Math.round((stats.totals.netCrenelleRevenueKobo / stats.totals.gmvKobo) * 100)
                    )
                  : 0
              }
              color={PDF_COLORS.emerald}
              height={3.5}
            />
            <Text style={pdfStyles.kpiSub}>
              Tickets{' '}
              {formatMoney(
                stats.totals.ticketNetRevenueKobo ?? stats.totals.netCrenelleRevenueKobo,
                stats.currency
              )}{' '}
              + Cap {formatMoney(stats.totals.netCapacityRevenueKobo ?? 0, stats.currency)}
            </Text>
          </View>

          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.ink }]}>
            <Text style={pdfStyles.kpiLabel}>ORGANIZER PAYOUTS</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={[pdfStyles.kpiValue, { fontSize: 12.5 }]}>
                {formatMoney(stats.totals.organiserPayoutKobo, stats.currency)}
              </Text>
            </View>
            <PdfProgressBar
              pct={
                stats.totals.gmvKobo > 0
                  ? Math.min(
                      100,
                      Math.round((stats.totals.organiserPayoutKobo / stats.totals.gmvKobo) * 100)
                    )
                  : 0
              }
              color={PDF_COLORS.ink}
              height={3.5}
            />
            <Text style={pdfStyles.kpiSub}>Disbursed to organizers</Text>
          </View>

          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.smoke }]}>
            <Text style={pdfStyles.kpiLabel}>ESTIMATED VAT (7.5%)</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={[pdfStyles.kpiValue, { fontSize: 12.5 }]}>
                {formatMoney(stats.taxEstimate.vatEstimateKobo, stats.currency)}
              </Text>
            </View>
            <PdfProgressBar
              pct={stats.taxEstimate.vatEstimateKobo > 0 ? 7.5 : 0}
              color={PDF_COLORS.smoke}
              height={3.5}
            />
            <Text style={pdfStyles.kpiSub}>On net Crenelle revenue</Text>
          </View>
        </View>

        {/* Section 02: 6-Month Revenue Trend + Vector Bar Chart */}
        <PdfSectionHeader
          index="02"
          title="6-Month Revenue Trend"
          subtitle="GMV vs. Platform Revenue"
        />

        {stats.monthlyTrend.length > 0 && (
          <View style={localStyles.chartCard}>
            <View style={localStyles.chartLegendRow}>
              <View style={localStyles.legendGroup}>
                <View style={localStyles.legendItem}>
                  <View style={[localStyles.legendSwatch, { backgroundColor: PDF_COLORS.ink }]} />
                  <Text style={localStyles.legendText}>GROSS GMV</Text>
                </View>
                <View style={localStyles.legendItem}>
                  <View
                    style={[localStyles.legendSwatch, { backgroundColor: PDF_COLORS.emerald }]}
                  />
                  <Text style={localStyles.legendText}>PLATFORM REVENUE</Text>
                </View>
              </View>
              <Text style={pdfStyles.sectionSubtext}>
                {rawMaxGmv > 0 ? `Peak: ${formatMoney(rawMaxGmv, stats.currency)}` : 'No volume recorded'}
              </Text>
            </View>

            <Svg viewBox="0 0 500 68" preserveAspectRatio="none" style={{ width: '100%', height: 64 }}>
              <Line x1="0" y1="67" x2="500" y2="67" stroke={PDF_COLORS.border} strokeWidth="1" />
              <Line
                x1="0"
                y1="34"
                x2="500"
                y2="34"
                stroke={PDF_COLORS.borderSubtle}
                strokeWidth="0.75"
              />
              {stats.monthlyTrend.map((row, idx) => {
                if (row.gmvKobo <= 0) return null
                const count = Math.max(1, stats.monthlyTrend.length)
                const slotWidth = 500 / count
                const groupCenter = idx * slotWidth + slotWidth / 2
                const gmvH = Math.max(2, Math.round((row.gmvKobo / maxMonthlyGmv) * 60))
                return (
                  <Rect
                    key={`gmv-${row.month}`}
                    x={groupCenter - 13}
                    y={67 - gmvH}
                    width="11"
                    height={gmvH}
                    rx="1"
                    fill={PDF_COLORS.ink}
                  />
                )
              })}
              {stats.monthlyTrend.map((row, idx) => {
                if (row.platformFeeKobo <= 0) return null
                const count = Math.max(1, stats.monthlyTrend.length)
                const slotWidth = 500 / count
                const groupCenter = idx * slotWidth + slotWidth / 2
                const feeH = Math.max(2, Math.round((row.platformFeeKobo / maxMonthlyGmv) * 60))
                return (
                  <Rect
                    key={`fee-${row.month}`}
                    x={groupCenter + 2}
                    y={67 - feeH}
                    width="11"
                    height={feeH}
                    rx="1"
                    fill={PDF_COLORS.emerald}
                  />
                )
              })}
            </Svg>

            <View style={localStyles.chartLabelsRow}>
              {stats.monthlyTrend.map((row) => (
                <Text key={row.month} style={localStyles.chartMonthLabel}>
                  {row.label}
                </Text>
              ))}
            </View>
          </View>
        )}

        <View style={pdfStyles.table}>
          <View style={pdfStyles.tableHeader}>
            <Text style={[pdfStyles.tableHeaderCell, { width: '22%' }]}>MONTH</Text>
            <Text style={[pdfStyles.tableHeaderCell, { width: '18%', textAlign: 'center' }]}>
              TXNS
            </Text>
            <Text style={[pdfStyles.tableHeaderCell, { width: '20%', textAlign: 'right' }]}>GMV</Text>
            <Text style={[pdfStyles.tableHeaderCell, { width: '20%', textAlign: 'right' }]}>
              PLATFORM REVENUE
            </Text>
            <Text style={[pdfStyles.tableHeaderCell, { width: '20%', textAlign: 'right' }]}>
              ORGANIZER PAYOUTS
            </Text>
          </View>

          {stats.monthlyTrend.map((row, idx) => (
            <View
              key={row.month}
              style={[
                pdfStyles.tableRow,
                idx % 2 === 0 ? pdfStyles.tableRowEven : pdfStyles.tableRowOdd,
              ]}
            >
              <Text style={[pdfStyles.tableCellBold, { width: '22%' }]}>{row.label}</Text>
              <Text style={[pdfStyles.tableCell, { width: '18%', textAlign: 'center' }]}>
                {row.transactionCount}
              </Text>
              <Text style={[pdfStyles.tableCell, { width: '20%', textAlign: 'right' }]}>
                {formatMoney(row.gmvKobo, stats.currency)}
              </Text>
              <Text
                style={[
                  row.platformFeeKobo > 0 ? pdfStyles.tableCellEmerald : pdfStyles.tableCellMuted,
                  { width: '20%', textAlign: 'right' },
                ]}
              >
                {formatMoney(row.platformFeeKobo, stats.currency)}
              </Text>
              <Text style={[pdfStyles.tableCell, { width: '20%', textAlign: 'right' }]}>
                {formatMoney(row.organiserPayoutKobo, stats.currency)}
              </Text>
            </View>
          ))}
        </View>

        {/* Section 03: Top Earning Events */}
        {stats.topEvents.length > 0 && (
          <>
            <PdfSectionHeader
              index="03"
              title="Top Revenue Generating Events"
              subtitle={`Top ${stats.topEvents.length} Events`}
            />

            <View style={pdfStyles.table}>
              <View style={pdfStyles.tableHeader}>
                <Text style={[pdfStyles.tableHeaderCell, { width: '38%' }]}>EVENT</Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '16%', textAlign: 'center' }]}>
                  TICKETS
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '23%', textAlign: 'right' }]}>
                  GROSS GMV
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '23%', textAlign: 'right' }]}>
                  CRENELLE FEE
                </Text>
              </View>

              {stats.topEvents.map((evt, idx) => (
                <View
                  key={evt.eventId}
                  style={[
                    pdfStyles.tableRow,
                    idx % 2 === 0 ? pdfStyles.tableRowEven : pdfStyles.tableRowOdd,
                  ]}
                >
                  <Text style={[pdfStyles.tableCellBold, { width: '38%' }]}>{evt.eventTitle}</Text>
                  <Text style={[pdfStyles.tableCell, { width: '16%', textAlign: 'center' }]}>
                    {evt.ticketsSold}
                  </Text>
                  <Text style={[pdfStyles.tableCell, { width: '23%', textAlign: 'right' }]}>
                    {formatMoney(evt.gmvKobo, evt.currency)}
                  </Text>
                  <Text style={[pdfStyles.tableCellEmerald, { width: '23%', textAlign: 'right' }]}>
                    {formatMoney(evt.platformFeeKobo, evt.currency)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Tax Disclaimer Box */}
        <View style={localStyles.disclaimerBox}>
          <Text style={localStyles.disclaimerTitle}>Tax & Statutory Disclaimer</Text>
          <Text style={localStyles.disclaimerText}>{stats.taxEstimate.disclaimer}</Text>
        </View>

        <PdfFooter brandText={`${COMPANY_LEGAL_NAME.toUpperCase()} • CONFIDENTIAL FINANCIAL STATEMENT`} />
      </Page>
    </Document>
  )
}
