import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import { formatEventTime } from '@/lib/date-time'
import {
  PDF_COLORS,
  pdfStyles,
  PdfMasthead,
  PdfCompactHeader,
  PdfSectionHeader,
  PdfProgressBar,
  PdfStackedBar,
  PdfFooter,
} from '@/components/pdf/pdf-primitives'

export interface EventSummaryReportProps {
  event: {
    name: string
    date: string
    time: string | null
    timezone?: string
    venue: string
    description?: string | null
    capacity?: number | null
    event_type?: 'open' | 'closed'
    registration_slug?: string | null
    auto_approve_registrations?: boolean
    agenda?: Array<{
      id: string
      time: string
      title: string
      description?: string
      speaker?: string
    }> | null
    speakers?: Array<{
      id: string
      name: string
      role: string
      company?: string
      bio?: string
    }> | null
    registration_questions?: Array<{
      id: string
      label: string
      type: string
      options?: string[]
      required?: boolean
    }> | null
  } | null
  stats: {
    totalSeats: number
    totalInvited: number
    arrived: number
    arrivedSeats: number
    pendingSeats: number
    arrivalRate: number
    capacityUtilization?: number
    peakCheckInTime: string
    entranceStats: Array<{ label: string; count: number; percentage?: number }>
    recentEntries: Array<{
      guestName: string
      seatInfo: string | null
      tierName?: string | null
      scannedAt: string
      partySize: number
      scannerGate?: string | null
    }>
    financials?: {
      grossRevenueKobo: number
      platformFeeKobo: number
      organiserPayoutKobo: number
      currency: string
      paidTicketsCount: number
      freeTicketsCount: number
    }
    tierBreakdown?: Array<{
      id: string
      name: string
      priceKobo: number
      currency: string
      capacity: number | null
      allocatedCount: number
      arrivedCount: number
      revenueKobo: number
    }>
    registrationFunnel?: {
      totalApplications: number
      accepted: number
      pending: number
      waitlist: number
      rejected: number
      sources: {
        publicRegistration: number
        csvImport: number
        manual: number
      }
    }
    customQuestions?: Array<{
      id: string
      label: string
      type: string
      responsesCount: number
      topAnswers?: Array<{ text: string; count: number }>
      aiSummary?: string // Gemini-generated prose for 'text' type questions
    }>
  }
}

const localStyles = StyleSheet.create({
  // Pipeline & Gate Panels
  panelCard: {
    backgroundColor: PDF_COLORS.paper,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderRadius: 2,
    padding: 10,
  },
  funnelGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    marginBottom: 8,
  },
  funnelCell: {
    flex: 1,
    backgroundColor: PDF_COLORS.surfaceSubtle,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderRadius: 2,
    paddingVertical: 6,
    paddingHorizontal: 5,
    alignItems: 'center',
  },
  funnelLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 5.8,
    textTransform: 'uppercase',
    color: PDF_COLORS.smoke,
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  funnelValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 12,
    color: PDF_COLORS.ink,
  },
  sourceStrip: {
    borderTopWidth: 0.75,
    borderTopColor: PDF_COLORS.border,
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  sourceText: {
    fontFamily: 'Helvetica',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
  },
  sourceBold: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.ink,
  },

  // Invitation Distribution Fallback
  distRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.borderSubtle,
  },
  distLabel: {
    fontFamily: 'Helvetica',
    fontSize: 7.5,
    color: PDF_COLORS.smoke,
  },
  distValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: PDF_COLORS.ink,
  },

  // Gate Traffic Rows
  gateItem: {
    marginBottom: 8,
  },
  gateMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  gateLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
    color: PDF_COLORS.lead,
    letterSpacing: 0.4,
  },
  gateCount: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
    color: PDF_COLORS.ink,
  },

  // Agenda Timeline
  agendaItem: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.borderSubtle,
    backgroundColor: PDF_COLORS.paper,
  },
  agendaTimeBadge: {
    width: 78,
    fontFamily: 'Courier-Bold',
    fontSize: 7,
    color: PDF_COLORS.ink,
    paddingTop: 1,
  },
  agendaContent: {
    flex: 1,
  },
  agendaTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    color: PDF_COLORS.ink,
  },
  agendaSpeaker: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.8,
    color: PDF_COLORS.smoke,
    marginTop: 2,
  },
  agendaDesc: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.smoke,
    marginTop: 2,
    lineHeight: 1.35,
  },

  // Speakers Grid
  speakersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  speakerCard: {
    width: '48.5%',
    backgroundColor: PDF_COLORS.paper,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderLeftWidth: 2,
    borderLeftColor: PDF_COLORS.ink,
    borderRadius: 2,
    padding: 8,
  },
  speakerName: {
    fontFamily: 'Times-Bold',
    fontSize: 10,
    color: PDF_COLORS.ink,
  },
  speakerRole: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.8,
    color: PDF_COLORS.smoke,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  speakerBio: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.smoke,
    marginTop: 4,
    lineHeight: 1.35,
  },

  // Custom Questions
  questionBox: {
    backgroundColor: PDF_COLORS.paper,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderRadius: 2,
    padding: 9,
    marginBottom: 8,
  },
  questionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  questionTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    color: PDF_COLORS.ink,
    flex: 1,
    paddingRight: 8,
  },
  questionBadge: {
    paddingVertical: 2,
    paddingHorizontal: 5,
    backgroundColor: PDF_COLORS.surfaceSubtle,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderRadius: 2,
  },
  questionBadgeText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 5.5,
    letterSpacing: 0.6,
    color: PDF_COLORS.smoke,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 6,
  },
  chartBarLabel: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.lead,
    width: '36%',
  },
  chartBarTrackWrap: {
    flex: 1,
  },
  chartBarCount: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
    color: PDF_COLORS.smoke,
    width: '16%',
    textAlign: 'right',
  },
  aiSummaryBox: {
    backgroundColor: PDF_COLORS.surfaceSubtle,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.border,
    borderLeftWidth: 2,
    borderLeftColor: PDF_COLORS.ink,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 2,
  },
  aiSummaryLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6,
    color: PDF_COLORS.ink,
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  aiSummaryText: {
    fontFamily: 'Helvetica',
    fontSize: 7.2,
    color: PDF_COLORS.lead,
    lineHeight: 1.45,
  },
  answerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
    borderBottomWidth: 0.5,
    borderBottomColor: PDF_COLORS.borderSubtle,
  },
  answerText: {
    fontFamily: 'Helvetica',
    fontSize: 7,
    color: PDF_COLORS.lead,
  },
  answerCount: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
    color: PDF_COLORS.ink,
  },
})

function formatCurrency(kobo: number, currency: string = 'NGN'): string {
  const major = Math.round(kobo / 100)
  return `${currency} ${major.toLocaleString('en-NG')}`
}

function formatSectionIndex(num: number): string {
  return num < 10 ? `0${num}` : `${num}`
}

export function EventSummaryReport({ event, stats }: EventSummaryReportProps) {
  const formattedDate = event?.date
    ? new Date(event.date).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'N/A'

  const safeArrivalRate = Math.min(100, Math.max(0, stats.arrivalRate))
  const safePendingSeats = Math.max(0, stats.pendingSeats)
  const safeNoShowRate = Math.max(0, 100 - safeArrivalRate)

  const totalCapacity =
    event?.capacity && event.capacity > 0
      ? Math.max(event.capacity, stats.totalSeats, stats.arrived)
      : stats.totalSeats > 0
        ? stats.totalSeats
        : null

  const capacityPct =
    totalCapacity && totalCapacity > 0
      ? Math.min(100, Math.round((stats.arrived / totalCapacity) * 100))
      : null

  const isPaidEvent = Boolean(stats.financials && stats.financials.grossRevenueKobo > 0)
  const hasTierData = Boolean(stats.tierBreakdown && stats.tierBreakdown.length > 0)
  const hasFunnelData = Boolean(
    stats.registrationFunnel && stats.registrationFunnel.totalApplications > 0
  )
  const hasAgenda = Boolean(event?.agenda && event.agenda.length > 0)
  const hasSpeakers = Boolean(event?.speakers && event.speakers.length > 0)
  const hasQuestions = Boolean(stats.customQuestions && stats.customQuestions.length > 0)

  const trimmedDescription = event?.description
    ? event.description.length > 150
      ? `${event.description.slice(0, 147)}...`
      : event.description
    : null

  let page1Section = 1
  const scorecardIndex = formatSectionIndex(page1Section++)
  const tiersIndex = hasTierData ? formatSectionIndex(page1Section++) : null
  const pipelineIndex = formatSectionIndex(page1Section++)
  const gatesIndex = formatSectionIndex(page1Section++)
  const auditIndex = formatSectionIndex(page1Section++)

  let page2Section = page1Section
  const agendaIndex = hasAgenda ? formatSectionIndex(page2Section++) : null
  const speakersIndex = hasSpeakers ? formatSectionIndex(page2Section++) : null
  const questionsIndex = hasQuestions ? formatSectionIndex(page2Section++) : null
  const extendedAuditIndex =
    stats.recentEntries.length > 8 ? formatSectionIndex(page2Section++) : null

  return (
    <Document title={`${event?.name || 'Event'} - Executive Summary`} author="Crenelle">
      {/* ── PAGE 1: Executive Overview, Financials & Attendance Intelligence ── */}
      <Page size="A4" style={pdfStyles.page}>
        <PdfMasthead
          eyebrow="EXECUTIVE POST-EVENT INTELLIGENCE"
          badge={event?.event_type === 'open' ? 'OPEN REGISTRATION' : 'PRIVATE INVITATION'}
          title={event?.name || 'Untitled Event'}
          subtitle={trimmedDescription}
          metaItems={[
            { label: 'EVENT DATE', value: formattedDate },
            {
              label: 'DOORS & TIME',
              value: `${formatEventTime(event?.time) || 'N/A'}${event?.timezone ? ` (${event.timezone})` : ''}`,
            },
            { label: 'VENUE', value: event?.venue || 'N/A' },
            {
              label: 'CAPACITY',
              value: totalCapacity ? `${totalCapacity.toLocaleString('en-NG')} Seats` : 'Unlimited',
            },
          ]}
        />

        {/* Section 01: Executive Scorecard */}
        <PdfSectionHeader
          index={scorecardIndex}
          title="Executive Scorecard"
          subtitle="Key Performance & Attendance Metrics"
          marginTop={2}
        />

        <View style={pdfStyles.kpiGrid}>
          {/* KPI 1: Attendance Rate */}
          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.emerald }]}>
            <Text style={pdfStyles.kpiLabel}>ATTENDANCE RATE</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={[pdfStyles.kpiValue, { color: PDF_COLORS.emerald }]}>
                {safeArrivalRate}%
              </Text>
            </View>
            <PdfProgressBar pct={safeArrivalRate} color={PDF_COLORS.emerald} height={3.5} />
            <Text style={pdfStyles.kpiSub}>
              {stats.arrivedSeats} of {stats.totalInvited} invited checked in
            </Text>
          </View>

          {/* KPI 2: Total Admitted */}
          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.ink }]}>
            <Text style={pdfStyles.kpiLabel}>TOTAL ADMITTED</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={pdfStyles.kpiValue}>{stats.arrived}</Text>
              <Text style={pdfStyles.kpiUnit}>guests</Text>
            </View>
            <PdfProgressBar pct={capacityPct ?? 0} color={PDF_COLORS.ink} height={3.5} />
            <Text style={pdfStyles.kpiSub}>
              {capacityPct !== null
                ? `${capacityPct}% venue capacity reached`
                : `${stats.totalSeats} total seats`}
            </Text>
          </View>

          {/* KPI 3: Gross Revenue or No-Shows */}
          <View
            style={[
              pdfStyles.kpiCard,
              {
                borderTopColor:
                  isPaidEvent && stats.financials ? PDF_COLORS.emerald : PDF_COLORS.red,
              },
            ]}
          >
            {isPaidEvent && stats.financials ? (
              <>
                <Text style={pdfStyles.kpiLabel}>GROSS REVENUE</Text>
                <View style={pdfStyles.kpiValueRow}>
                  <Text
                    style={[
                      pdfStyles.kpiValue,
                      { color: PDF_COLORS.emerald, fontSize: 13.5 },
                    ]}
                  >
                    {formatCurrency(stats.financials.grossRevenueKobo, stats.financials.currency)}
                  </Text>
                </View>
                <PdfProgressBar pct={100} color={PDF_COLORS.emerald} height={3.5} />
                <Text style={pdfStyles.kpiSub}>
                  Payout:{' '}
                  {formatCurrency(stats.financials.organiserPayoutKobo, stats.financials.currency)}
                </Text>
              </>
            ) : (
              <>
                <Text style={pdfStyles.kpiLabel}>NO-SHOWS</Text>
                <View style={pdfStyles.kpiValueRow}>
                  <Text style={[pdfStyles.kpiValue, { color: PDF_COLORS.red }]}>
                    {safePendingSeats}
                  </Text>
                  <Text style={pdfStyles.kpiUnit}>seats</Text>
                </View>
                <PdfProgressBar pct={safeNoShowRate} color={PDF_COLORS.red} height={3.5} />
                <Text style={pdfStyles.kpiSub}>{safeNoShowRate}% pending invitations</Text>
              </>
            )}
          </View>

          {/* KPI 4: Peak Check-In */}
          <View style={[pdfStyles.kpiCard, { borderTopColor: PDF_COLORS.ink }]}>
            <Text style={pdfStyles.kpiLabel}>PEAK CHECK-IN</Text>
            <View style={pdfStyles.kpiValueRow}>
              <Text style={[pdfStyles.kpiValue, { fontSize: 14 }]}>
                {stats.peakCheckInTime.split(' (')[0]}
              </Text>
            </View>
            <PdfProgressBar
              pct={stats.peakCheckInTime === 'N/A' ? 0 : 100}
              color={PDF_COLORS.ink}
              height={3.5}
            />
            <Text style={pdfStyles.kpiSub}>
              {stats.peakCheckInTime.includes('(')
                ? stats.peakCheckInTime.substring(stats.peakCheckInTime.indexOf('('))
                : 'Highest 30-min window'}
            </Text>
          </View>
        </View>

        {/* Section 02: Ticket Tiers & Financial Performance (If configured) */}
        {hasTierData && tiersIndex && (
          <>
            <PdfSectionHeader
              index={tiersIndex}
              title="Ticket Tiers & Revenue Breakdown"
              subtitle={
                stats.financials
                  ? `${stats.financials.paidTicketsCount} Paid · ${stats.financials.freeTicketsCount} Free`
                  : undefined
              }
            />

            <View style={pdfStyles.table}>
              <View style={pdfStyles.tableHeader}>
                <Text style={[pdfStyles.tableHeaderCell, { width: '28%' }]}>TIER NAME</Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '18%' }]}>PRICE</Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '18%', textAlign: 'center' }]}>
                  ALLOCATED
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '18%', textAlign: 'center' }]}>
                  ADMITTED
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, { width: '18%', textAlign: 'right' }]}>
                  REVENUE
                </Text>
              </View>

              {stats.tierBreakdown?.map((tier, index) => {
                const turnOut =
                  tier.allocatedCount > 0
                    ? Math.round((tier.arrivedCount / tier.allocatedCount) * 100)
                    : 0
                return (
                  <View
                    key={tier.id}
                    style={[
                      pdfStyles.tableRow,
                      index % 2 === 0 ? pdfStyles.tableRowEven : pdfStyles.tableRowOdd,
                    ]}
                  >
                    <Text style={[pdfStyles.tableCellBold, { width: '28%' }]}>{tier.name}</Text>
                    <Text style={[pdfStyles.tableCell, { width: '18%' }]}>
                      {tier.priceKobo > 0 ? formatCurrency(tier.priceKobo, tier.currency) : 'Free'}
                    </Text>
                    <Text style={[pdfStyles.tableCell, { width: '18%', textAlign: 'center' }]}>
                      {tier.allocatedCount} {tier.capacity ? `/ ${tier.capacity}` : ''}
                    </Text>
                    <Text
                      style={[pdfStyles.tableCellEmerald, { width: '18%', textAlign: 'center' }]}
                    >
                      {tier.arrivedCount} ({turnOut}%)
                    </Text>
                    <Text style={[pdfStyles.tableCellBold, { width: '18%', textAlign: 'right' }]}>
                      {tier.revenueKobo > 0 ? formatCurrency(tier.revenueKobo, tier.currency) : '—'}
                    </Text>
                  </View>
                )
              })}
            </View>
          </>
        )}

        {/* Section 02/03: Registration Funnel & Gate Logistics */}
        <View style={pdfStyles.twoCol}>
          {/* Column 1: Registration Pipeline */}
          <View style={pdfStyles.col}>
            <PdfSectionHeader index={pipelineIndex} title="Registration Pipeline" />

            {hasFunnelData && stats.registrationFunnel ? (
              <View style={localStyles.panelCard}>
                <PdfStackedBar
                  height={5.5}
                  segments={[
                    { value: stats.registrationFunnel.accepted, color: PDF_COLORS.emerald },
                    { value: stats.registrationFunnel.pending, color: PDF_COLORS.amber },
                    { value: stats.registrationFunnel.waitlist, color: PDF_COLORS.ash },
                    { value: stats.registrationFunnel.rejected, color: PDF_COLORS.red },
                  ]}
                />

                <View style={localStyles.funnelGrid}>
                  <View style={localStyles.funnelCell}>
                    <Text style={localStyles.funnelLabel}>ACCEPTED</Text>
                    <Text style={[localStyles.funnelValue, { color: PDF_COLORS.emerald }]}>
                      {stats.registrationFunnel.accepted}
                    </Text>
                  </View>
                  <View style={localStyles.funnelCell}>
                    <Text style={localStyles.funnelLabel}>PENDING</Text>
                    <Text style={[localStyles.funnelValue, { color: PDF_COLORS.amber }]}>
                      {stats.registrationFunnel.pending}
                    </Text>
                  </View>
                  <View style={localStyles.funnelCell}>
                    <Text style={localStyles.funnelLabel}>WAITLIST</Text>
                    <Text style={localStyles.funnelValue}>
                      {stats.registrationFunnel.waitlist}
                    </Text>
                  </View>
                  <View style={localStyles.funnelCell}>
                    <Text style={localStyles.funnelLabel}>REJECTED</Text>
                    <Text style={[localStyles.funnelValue, { color: PDF_COLORS.red }]}>
                      {stats.registrationFunnel.rejected}
                    </Text>
                  </View>
                </View>

                <View style={localStyles.sourceStrip}>
                  <Text style={localStyles.sourceText}>
                    Web Portal:{' '}
                    <Text style={localStyles.sourceBold}>
                      {stats.registrationFunnel.sources.publicRegistration}
                    </Text>
                  </Text>
                  <Text style={localStyles.sourceText}>
                    CSV Import:{' '}
                    <Text style={localStyles.sourceBold}>
                      {stats.registrationFunnel.sources.csvImport}
                    </Text>
                  </Text>
                  <Text style={localStyles.sourceText}>
                    Direct:{' '}
                    <Text style={localStyles.sourceBold}>
                      {stats.registrationFunnel.sources.manual}
                    </Text>
                  </Text>
                </View>
              </View>
            ) : (
              <View style={localStyles.panelCard}>
                <Text style={pdfStyles.kpiLabel}>INVITATION DISTRIBUTION</Text>
                <View style={localStyles.distRow}>
                  <Text style={localStyles.distLabel}>Total Invitations</Text>
                  <Text style={localStyles.distValue}>{stats.totalInvited}</Text>
                </View>
                <View style={localStyles.distRow}>
                  <Text style={localStyles.distLabel}>Checked-in Guests</Text>
                  <Text style={[localStyles.distValue, { color: PDF_COLORS.emerald }]}>
                    {stats.arrived}
                  </Text>
                </View>
                <View style={[localStyles.distRow, { borderBottomWidth: 0 }]}>
                  <Text style={localStyles.distLabel}>No-show Rate</Text>
                  <Text style={[localStyles.distValue, { color: PDF_COLORS.red }]}>
                    {safeNoShowRate}%
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Column 2: Entrance Gate Traffic */}
          <View style={pdfStyles.col}>
            <PdfSectionHeader index={gatesIndex} title="Entrance Gate Traffic" />

            {stats.entranceStats.length === 0 ? (
              <View style={pdfStyles.emptyStateBox}>
                <Text style={pdfStyles.emptyStateTitle}>No entrance scan data recorded</Text>
                <Text style={pdfStyles.emptyStateSub}>
                  Gate distribution will appear once passes are scanned.
                </Text>
              </View>
            ) : (
              <View style={localStyles.panelCard}>
                {stats.entranceStats.map((gate, idx) => {
                  const gatePct =
                    stats.arrived > 0 ? Math.round((gate.count / stats.arrived) * 100) : 0
                  const isLast = idx === stats.entranceStats.length - 1
                  return (
                    <View
                      key={gate.label}
                      style={[localStyles.gateItem, isLast ? { marginBottom: 0 } : {}]}
                    >
                      <View style={localStyles.gateMeta}>
                        <Text style={localStyles.gateLabel}>{gate.label.toUpperCase()}</Text>
                        <Text style={localStyles.gateCount}>
                          {gate.count} scans ({gatePct}%)
                        </Text>
                      </View>
                      <PdfProgressBar
                        pct={gatePct}
                        color={gatePct > 0 ? PDF_COLORS.emerald : PDF_COLORS.ink}
                        height={4.5}
                      />
                    </View>
                  )
                })}
              </View>
            )}
          </View>
        </View>

        {/* Section 04/05: Recent Arrivals Ledger (Top 8 for Page 1) */}
        <PdfSectionHeader
          index={auditIndex}
          title="Recent Admissions Audit Log"
          subtitle="Timestamped Door Scanner Entries"
        />

        {stats.recentEntries.length === 0 ? (
          <View style={pdfStyles.emptyStateBox}>
            <Text style={pdfStyles.emptyStateTitle}>No arrivals recorded yet</Text>
            <Text style={pdfStyles.emptyStateSub}>
              Timestamped door scanner entries will populate here once guest check-in begins.
            </Text>
          </View>
        ) : (
          <View style={pdfStyles.table}>
            <View style={pdfStyles.tableHeader}>
              <Text style={[pdfStyles.tableHeaderCell, { width: '32%' }]}>GUEST NAME</Text>
              <Text style={[pdfStyles.tableHeaderCell, { width: '22%' }]}>TIER / SEAT</Text>
              <Text style={[pdfStyles.tableHeaderCell, { width: '20%' }]}>TIME</Text>
              <Text style={[pdfStyles.tableHeaderCell, { width: '16%' }]}>GATE</Text>
              <Text style={[pdfStyles.tableHeaderCell, { width: '10%', textAlign: 'right' }]}>
                PARTY
              </Text>
            </View>

            {stats.recentEntries.slice(0, 8).map((entry, index) => (
              <View
                key={index}
                style={[
                  pdfStyles.tableRow,
                  index % 2 === 0 ? pdfStyles.tableRowEven : pdfStyles.tableRowOdd,
                ]}
              >
                <Text style={[pdfStyles.tableCellBold, { width: '32%' }]}>{entry.guestName}</Text>
                <Text style={[pdfStyles.tableCellMuted, { width: '22%' }]}>
                  {entry.tierName || entry.seatInfo || 'Standard'}
                </Text>
                <Text style={[pdfStyles.tableCell, { width: '20%' }]}>
                  {new Date(entry.scannedAt).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </Text>
                <Text style={[pdfStyles.tableCellMuted, { width: '16%' }]}>
                  {entry.scannerGate || 'Main Gate'}
                </Text>
                <Text style={[pdfStyles.tableCellEmerald, { width: '10%', textAlign: 'right' }]}>
                  {entry.partySize > 1 ? `+${entry.partySize}` : '1'}
                </Text>
              </View>
            ))}
          </View>
        )}

        <PdfFooter brandText="CRENELLE INTELLIGENCE // EVENT PERFORMANCE REPORT" />
      </Page>

      {/* ── PAGE 2: Program Lineup, Speakers & Custom Survey Insights (If data exists) ── */}
      {(hasAgenda || hasSpeakers || hasQuestions || stats.recentEntries.length > 8) && (
        <Page size="A4" style={pdfStyles.page}>
          <PdfCompactHeader
            eyebrow="PRODUCTION DETAILS & INSIGHTS"
            title={event?.name || 'Untitled Event'}
          />

          {/* Agenda Schedule */}
          {hasAgenda && agendaIndex && (
            <>
              <PdfSectionHeader
                index={agendaIndex}
                title="Event Schedule & Agenda"
                marginTop={2}
              />

              <View style={[pdfStyles.table, { marginBottom: 12 }]}>
                {event?.agenda?.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      localStyles.agendaItem,
                      idx % 2 === 1 ? { backgroundColor: PDF_COLORS.surfaceSubtle } : {},
                      idx === (event.agenda?.length ?? 0) - 1 ? { borderBottomWidth: 0 } : {},
                    ]}
                  >
                    <Text style={localStyles.agendaTimeBadge}>{formatEventTime(item.time)}</Text>
                    <View style={localStyles.agendaContent}>
                      <Text style={localStyles.agendaTitle}>{item.title}</Text>
                      {item.speaker ? (
                        <Text style={localStyles.agendaSpeaker}>Speaker: {item.speaker}</Text>
                      ) : null}
                      {item.description ? (
                        <Text style={localStyles.agendaDesc}>{item.description}</Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Featured Speakers */}
          {hasSpeakers && speakersIndex && (
            <>
              <PdfSectionHeader
                index={speakersIndex}
                title="Featured Speakers & Keynotes"
              />

              <View style={localStyles.speakersGrid}>
                {event?.speakers?.map((s) => (
                  <View key={s.id} style={localStyles.speakerCard}>
                    <Text style={localStyles.speakerName}>{s.name}</Text>
                    <Text style={localStyles.speakerRole}>
                      {s.role}
                      {s.company ? ` · ${s.company}` : ''}
                    </Text>
                    {s.bio ? (
                      <Text style={localStyles.speakerBio}>
                        {s.bio.slice(0, 120)}
                        {s.bio.length > 120 ? '...' : ''}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Custom Questions / Form Responses Insights */}
          {hasQuestions && questionsIndex && (
            <>
              <PdfSectionHeader
                index={questionsIndex}
                title="Custom Registration Question Responses"
              />

              <View style={{ marginBottom: 10 }}>
                {stats.customQuestions?.map((q) => {
                  const isChoice = q.type === 'radio' || q.type === 'checkbox'
                  const isText = q.type === 'text'
                  const topCount = q.topAnswers?.[0]?.count ?? 1

                  return (
                    <View key={q.id} style={localStyles.questionBox}>
                      <View style={localStyles.questionHeaderRow}>
                        <Text style={localStyles.questionTitle}>
                          {q.label} ({q.responsesCount} responses)
                        </Text>
                        <View style={localStyles.questionBadge}>
                          <Text style={localStyles.questionBadgeText}>
                            {isChoice
                              ? q.type === 'checkbox'
                                ? 'MULTI-SELECT'
                                : 'SINGLE CHOICE'
                              : 'SHORT ANSWER'}
                          </Text>
                        </View>
                      </View>

                      {/* Radio / Checkbox — bar chart */}
                      {isChoice && q.topAnswers && q.topAnswers.length > 0 && (
                        <View>
                          {q.topAnswers.map((ans, aIdx) => {
                            const pct = Math.round((ans.count / topCount) * 100)
                            const displayPct =
                              q.responsesCount > 0
                                ? Math.round((ans.count / q.responsesCount) * 100)
                                : 0
                            return (
                              <View key={aIdx} style={localStyles.chartRow}>
                                <Text style={localStyles.chartBarLabel}>
                                  {ans.text.length > 30 ? `${ans.text.slice(0, 28)}…` : ans.text}
                                </Text>
                                <View style={localStyles.chartBarTrackWrap}>
                                  <PdfProgressBar
                                    pct={pct}
                                    color={PDF_COLORS.ink}
                                    height={5}
                                  />
                                </View>
                                <Text style={localStyles.chartBarCount}>
                                  {ans.count} ({displayPct}%)
                                </Text>
                              </View>
                            )
                          })}
                        </View>
                      )}

                      {/* Text — AI prose summary */}
                      {isText && (
                        <View style={localStyles.aiSummaryBox}>
                          <Text style={localStyles.aiSummaryLabel}>AI INSIGHT</Text>
                          {q.aiSummary ? (
                            <Text style={localStyles.aiSummaryText}>{q.aiSummary}</Text>
                          ) : (
                            (q.topAnswers ?? []).map((ans, aIdx) => (
                              <View key={aIdx} style={localStyles.answerRow}>
                                <Text style={localStyles.answerText}>• {ans.text}</Text>
                                <Text style={localStyles.answerCount}>{ans.count}</Text>
                              </View>
                            ))
                          )}
                        </View>
                      )}
                    </View>
                  )
                })}
              </View>
            </>
          )}

          {/* Additional Recent Arrivals (if more than 8) */}
          {stats.recentEntries.length > 8 && extendedAuditIndex && (
            <>
              <PdfSectionHeader
                index={extendedAuditIndex}
                title="Extended Admissions Log"
              />

              <View style={pdfStyles.table}>
                <View style={pdfStyles.tableHeader}>
                  <Text style={[pdfStyles.tableHeaderCell, { width: '32%' }]}>GUEST NAME</Text>
                  <Text style={[pdfStyles.tableHeaderCell, { width: '22%' }]}>TIER / SEAT</Text>
                  <Text style={[pdfStyles.tableHeaderCell, { width: '20%' }]}>TIME</Text>
                  <Text style={[pdfStyles.tableHeaderCell, { width: '16%' }]}>GATE</Text>
                  <Text style={[pdfStyles.tableHeaderCell, { width: '10%', textAlign: 'right' }]}>
                    PARTY
                  </Text>
                </View>

                {stats.recentEntries.slice(8, 20).map((entry, index) => (
                  <View
                    key={index}
                    style={[
                      pdfStyles.tableRow,
                      index % 2 === 0 ? pdfStyles.tableRowEven : pdfStyles.tableRowOdd,
                    ]}
                  >
                    <Text style={[pdfStyles.tableCellBold, { width: '32%' }]}>
                      {entry.guestName}
                    </Text>
                    <Text style={[pdfStyles.tableCellMuted, { width: '22%' }]}>
                      {entry.tierName || entry.seatInfo || 'Standard'}
                    </Text>
                    <Text style={[pdfStyles.tableCell, { width: '20%' }]}>
                      {new Date(entry.scannedAt).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </Text>
                    <Text style={[pdfStyles.tableCellMuted, { width: '16%' }]}>
                      {entry.scannerGate || 'Main Gate'}
                    </Text>
                    <Text style={[pdfStyles.tableCellEmerald, { width: '10%', textAlign: 'right' }]}>
                      {entry.partySize > 1 ? `+${entry.partySize}` : '1'}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}

          <PdfFooter brandText="CRENELLE INTELLIGENCE // EVENT PERFORMANCE REPORT" />
        </Page>
      )}
    </Document>
  )
}
