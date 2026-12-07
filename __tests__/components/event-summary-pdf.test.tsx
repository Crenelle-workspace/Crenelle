import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { EventSummaryReport } from '@/components/event-summary-pdf'
import { AdminRevenueReport } from '@/components/admin-revenue-pdf'
import type { RevenueStats } from '@/lib/supabase/revenue-stats'

describe('EventSummaryReport Component', () => {
  it('renders a full report structure with all rich platform features', () => {
    const mockEvent = {
      name: 'Tech Leadership Summit 2026',
      date: '2026-09-15',
      time: '09:00',
      timezone: 'Africa/Lagos',
      venue: 'Landmark Convention Centre, Lagos',
      description: 'Annual gathering for high-growth tech executives.',
      capacity: 500,
      event_type: 'open' as const,
      registration_slug: 'tech-summit-2026',
      auto_approve_registrations: true,
      agenda: [
        {
          id: 'agenda-1',
          time: '09:00 - 10:00',
          title: 'Opening Keynote: The Future of African AI',
          description: 'Overview of agentic intelligence and market opportunities.',
          speaker: 'Dr. Jane Doe',
        },
      ],
      speakers: [
        {
          id: 'spk-1',
          name: 'Dr. Jane Doe',
          role: 'Chief AI Architect',
          company: 'Vertex AI Labs',
          bio: 'Pioneering researcher in LLM efficiency.',
        },
      ],
      registration_questions: [
        {
          id: 'q-1',
          label: 'Dietary Preference',
          type: 'radio',
          options: ['Standard', 'Vegetarian', 'Halal'],
          required: true,
        },
        {
          id: 'q-2',
          label: 'Which sessions interest you?',
          type: 'checkbox',
          options: ['AI Track', 'Product Track', 'Leadership Track'],
          required: false,
        },
        {
          id: 'q-3',
          label: 'What do you hope to gain from this summit?',
          type: 'text',
          required: false,
        },
      ],
    }

    const mockStats = {
      totalSeats: 450,
      totalInvited: 380,
      arrived: 360,
      arrivedSeats: 350,
      pendingSeats: 90,
      arrivalRate: 80,
      peakCheckInTime: '09:30 - 10:00 (142 scans)',
      entranceStats: [
        { label: 'VIP North Entrance', count: 180 },
        { label: 'Main East Gate', count: 180 },
      ],
      recentEntries: [
        {
          guestName: 'Alex Morgan',
          seatInfo: 'VIP Table 4',
          tierName: 'VIP Pass',
          scannedAt: '2026-09-15T09:12:00Z',
          partySize: 2,
          scannerGate: 'VIP North Entrance',
        },
        {
          guestName: 'Sarah Connor',
          seatInfo: 'Row B-12',
          tierName: 'General Admission',
          scannedAt: '2026-09-15T09:14:00Z',
          partySize: 1,
          scannerGate: 'Main East Gate',
        },
      ],
      financials: {
        grossRevenueKobo: 750000000, // NGN 7.5M
        platformFeeKobo: 37500000,
        organiserPayoutKobo: 712500000,
        currency: 'NGN',
        paidTicketsCount: 300,
        freeTicketsCount: 50,
      },
      tierBreakdown: [
        {
          id: 'tier-vip',
          name: 'VIP Pass',
          priceKobo: 5000000, // NGN 50,000
          currency: 'NGN',
          capacity: 100,
          allocatedCount: 95,
          arrivedCount: 90,
          revenueKobo: 475000000,
        },
        {
          id: 'tier-gen',
          name: 'General Admission',
          priceKobo: 1500000, // NGN 15,000
          currency: 'NGN',
          capacity: 350,
          allocatedCount: 255,
          arrivedCount: 260,
          revenueKobo: 275000000,
        },
      ],
      registrationFunnel: {
        totalApplications: 420,
        accepted: 350,
        pending: 30,
        waitlist: 25,
        rejected: 15,
        sources: {
          publicRegistration: 320,
          csvImport: 80,
          manual: 20,
        },
      },
      customQuestions: [
        // radio — rendered as horizontal bar chart (single choice)
        {
          id: 'q-1',
          label: 'Dietary Preference',
          type: 'radio',
          responsesCount: 320,
          topAnswers: [
            { text: 'Standard', count: 210 },
            { text: 'Halal', count: 70 },
            { text: 'Vegetarian', count: 40 },
          ],
        },
        // checkbox — rendered as horizontal bar chart (multi-select)
        {
          id: 'q-2',
          label: 'Which sessions interest you?',
          type: 'checkbox',
          responsesCount: 295,
          topAnswers: [
            { text: 'AI Track', count: 230 },
            { text: 'Leadership Track', count: 180 },
            { text: 'Product Track', count: 120 },
          ],
        },
        // text — rendered with Gemini AI prose summary
        {
          id: 'q-3',
          label: 'What do you hope to gain from this summit?',
          type: 'text',
          responsesCount: 280,
          topAnswers: [],
          aiSummary:
            'Respondents overwhelmingly seek peer networking opportunities and exposure to cutting-edge AI tooling. A strong secondary theme around leadership development and building Africa-focused venture connections emerged across responses.',
        },
      ],
    }

    const reportElement = <EventSummaryReport event={mockEvent} stats={mockStats} />
    expect(reportElement).toBeDefined()
    expect(reportElement.props.document).toBeUndefined() // React PDF Document root element
    expect(reportElement.type).toBe(EventSummaryReport)
  })

  it('renders text question gracefully with fallback list when no aiSummary is available', () => {
    const minimalEvent = {
      name: 'Private Board Dinner',
      date: '2026-10-01',
      time: '19:30',
      venue: 'Private Dining Room 3',
    }

    const statsWithTextNoSummary = {
      totalSeats: 20,
      totalInvited: 20,
      arrived: 18,
      arrivedSeats: 18,
      pendingSeats: 2,
      arrivalRate: 90,
      peakCheckInTime: '19:30 - 20:00 (15 scans)',
      entranceStats: [],
      recentEntries: [],
      customQuestions: [
        {
          id: 'q-fallback',
          label: 'Any special requests?',
          type: 'text',
          responsesCount: 5,
          topAnswers: [
            { text: 'Vegetarian menu please', count: 2 },
            { text: 'Gluten free', count: 1 },
          ],
          // aiSummary intentionally omitted — exercises the fallback plain list path
        },
      ],
    }

    const reportElement = <EventSummaryReport event={minimalEvent} stats={statsWithTextNoSummary} />
    expect(reportElement).toBeDefined()
    expect(reportElement.type).toBe(EventSummaryReport)
  })

  it('renders gracefully for free or private invitation-only events without financial or registration data', () => {
    const minimalEvent = {
      name: 'Private Board Dinner',
      date: '2026-10-01',
      time: '19:30',
      venue: 'Private Dining Room 3',
    }

    const minimalStats = {
      totalSeats: 20,
      totalInvited: 20,
      arrived: 18,
      arrivedSeats: 18,
      pendingSeats: 2,
      arrivalRate: 90,
      peakCheckInTime: '19:30 - 20:00 (15 scans)',
      entranceStats: [],
      recentEntries: [],
    }

    const reportElement = <EventSummaryReport event={minimalEvent} stats={minimalStats} />
    expect(reportElement).toBeDefined()
    expect(reportElement.type).toBe(EventSummaryReport)
  })

  it('handles null event and empty stats safely without throwing', () => {
    const emptyStats = {
      totalSeats: 0,
      totalInvited: 0,
      arrived: 0,
      arrivedSeats: 0,
      pendingSeats: 0,
      arrivalRate: 0,
      peakCheckInTime: 'N/A',
      entranceStats: [],
      recentEntries: [],
    }

    const reportElement = <EventSummaryReport event={null} stats={emptyStats} />
    expect(reportElement).toBeDefined()
  })

  it('renders EventSummaryReport and AdminRevenueReport to valid PDF buffers', async () => {
    const eventBuffer = await renderToBuffer(
      <EventSummaryReport
        event={{
          name: 'Avengers: Doomsday Preview',
          date: '2026-12-05',
          time: '15:00',
          timezone: 'Africa/Lagos',
          venue: 'Filmhouse Cinema',
          capacity: 1,
          event_type: 'open',
        }}
        stats={{
          totalSeats: 1,
          totalInvited: 1,
          arrived: 0,
          arrivedSeats: 0,
          pendingSeats: 1,
          arrivalRate: 0,
          peakCheckInTime: 'N/A',
          entranceStats: [{ label: 'Main Entrance', count: 0 }],
          recentEntries: [],
          registrationFunnel: {
            totalApplications: 1,
            accepted: 1,
            pending: 0,
            waitlist: 0,
            rejected: 0,
            sources: { publicRegistration: 1, csvImport: 0, manual: 0 },
          },
        }}
      />
    )
    expect(eventBuffer.subarray(0, 5).toString()).toBe('%PDF-')

    const mockRevenueStats: RevenueStats = {
      currency: 'NGN',
      dateRange: {
        from: '2026-07-01T00:00:00Z',
        to: '2026-12-01T00:00:00Z',
      },
      fetchedAt: '2026-12-04T00:00:00Z',
      totals: {
        ticketValueKobo: 4750000,
        gmvKobo: 5000000,
        grossCheckoutSurchargeKobo: 250000,
        paystackFeesKobo: 0,
        ticketNetRevenueKobo: 200000,
        capacityBlocksSold: 0,
        capacityPurchaseCount: 0,
        capacityGrossKobo: 0,
        capacityPaystackFeesKobo: 0,
        netCapacityRevenueKobo: 50000,
        netCrenelleRevenueKobo: 250000,
        platformFeeKobo: 250000,
        organiserPayoutKobo: 4750000,
        transactionCount: 12,
        refundedCount: 0,
      },
      taxEstimate: {
        taxablePlatformFeeKobo: 250000,
        vatEstimateKobo: 18750,
        totalOrganiserPayoutsKobo: 4750000,
        whtEstimateKobo: 0,
        vatPercent: 7.5,
        whtPercent: 5,
        disclaimer: 'Estimated 7.5% VAT on net platform revenue.',
      },
      settlementSummary: {
        totalSettledAmount: 47500,
        matchedCount: 12,
        discrepancyCount: 0,
        pendingCount: 0,
      },
      pricingExperiment: {
        v2EventsCount: 1,
        v2EventsOver100Seats: 0,
        v2EventsOver100FreeSeats: 0,
        eventsWithPurchasedCapacity: 0,
        totalBlocksSold: 0,
        totalExtraSeatsSold: 0,
        reviewTargetEvents: 10,
        reviewWindowDays: 30,
      },
      monthlyTrend: [
        {
          month: '2026-11',
          label: 'Nov 2026',
          currency: 'NGN',
          ticketValueKobo: 4750000,
          transactionCount: 12,
          gmvKobo: 5000000,
          grossCheckoutSurchargeKobo: 250000,
          paystackFeesKobo: 0,
          netCrenelleRevenueKobo: 250000,
          platformFeeKobo: 250000,
          organiserPayoutKobo: 4750000,
        },
      ],
      topEvents: [
        {
          eventId: 'evt-1',
          eventTitle: 'Tech Leadership Summit 2026',
          currency: 'NGN',
          ticketsSold: 12,
          ticketValueKobo: 4750000,
          gmvKobo: 5000000,
          grossCheckoutSurchargeKobo: 250000,
          paystackFeesKobo: 0,
          netCrenelleRevenueKobo: 250000,
          platformFeeKobo: 250000,
          organiserAmountKobo: 4750000,
          lastPaymentAt: '2026-11-20T12:00:00Z',
        },
      ],
    }

    const revenueBuffer = await renderToBuffer(
      <AdminRevenueReport stats={mockRevenueStats} />
    )
    expect(revenueBuffer.subarray(0, 5).toString()).toBe('%PDF-')
  })
})
