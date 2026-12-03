import { createAdminClient } from '@/lib/supabase/admin'
import { listSettlements, getSettlementTransactions } from '@/lib/paystack'
import * as Sentry from '@sentry/nextjs'

export interface SettlementReconcileOrgResult {
  organizerId: string
  subaccountCode: string
  newSettlements: number
  discrepancies: number
  error?: string
}

export interface SettlementReconcileSummary {
  message: string
  processed: number
  totalNewSettlements: number
  totalDiscrepancies: number
  results: SettlementReconcileOrgResult[]
}

/**
 * Settlement Reconciliation Engine — matches Paystack subaccount settlements
 * back to Crenelle payment rows in `settlements` and `settlement_transactions`.
 */
export async function runSettlementReconciliation(): Promise<SettlementReconcileSummary> {
  const supabase = createAdminClient()
  const results: SettlementReconcileOrgResult[] = []

  const { data: paymentSettings, error: settingsError } = await supabase
    .from('organizer_payment_settings')
    .select('organizer_id, paystack_subaccount_code')
    .not('paystack_subaccount_code', 'is', null)
    .eq('is_verified', true)

  if (settingsError) {
    Sentry.captureException(settingsError, {
      extra: { context: 'settlement_reconciliation_fetch_settings' },
    })
    throw new Error('Failed to fetch payment settings')
  }

  if (!paymentSettings || paymentSettings.length === 0) {
    return {
      message: 'No verified subaccounts to reconcile',
      processed: 0,
      totalNewSettlements: 0,
      totalDiscrepancies: 0,
      results: [],
    }
  }

  let totalNewSettlements = 0
  let totalDiscrepancies = 0

  for (const settings of paymentSettings) {
    const { organizer_id: organizerId, paystack_subaccount_code: subaccountCode } = settings
    if (!subaccountCode) continue

    let newSettlements = 0
    let discrepancies = 0

    try {
      const allSettlements = await fetchAllSettlements(subaccountCode)

      if (allSettlements === null) {
        Sentry.captureMessage('[Settlement Reconcile] Failed to fetch settlements from Paystack', {
          level: 'error',
          extra: { organizerId, subaccountCode },
        })
        results.push({
          organizerId,
          subaccountCode,
          newSettlements: 0,
          discrepancies: 0,
          error: 'Paystack API error',
        })
        continue
      }

      const successSettlements = allSettlements.filter((s) => s.status === 'success')
      if (successSettlements.length === 0) {
        results.push({ organizerId, subaccountCode, newSettlements: 0, discrepancies: 0 })
        continue
      }

      const allPaystackIds = successSettlements.map((s) => String(s.id))
      const { data: existingSettlements } = await supabase
        .from('settlements')
        .select('paystack_settlement_id')
        .in('paystack_settlement_id', allPaystackIds)

      const alreadyProcessed = new Set(
        (existingSettlements ?? []).map((s) => s.paystack_settlement_id)
      )
      const newOnes = successSettlements.filter((s) => !alreadyProcessed.has(String(s.id)))

      for (const settlement of newOnes) {
        const txns = await fetchAllSettlementTransactions(settlement.id)

        if (txns === null) {
          Sentry.captureMessage('[Settlement Reconcile] Failed to fetch settlement transactions', {
            level: 'error',
            extra: { organizerId, settlementId: settlement.id },
          })
          continue
        }

        const settlementDate = settlement.settlement_date
          ? new Date(settlement.settlement_date).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0]

        const { data: newSettlement, error: insertError } = await supabase
          .from('settlements')
          .insert({
            organizer_id: organizerId,
            paystack_settlement_id: String(settlement.id),
            transfer_reference: settlement.transfer_reference ?? null,
            settlement_date: settlementDate,
            total_amount: settlement.net_amount / 100,
            status: 'PENDING',
          })
          .select('id')
          .single()

        if (insertError || !newSettlement) {
          Sentry.captureException(insertError, {
            extra: { organizerId, settlementId: settlement.id, context: 'settlement_insert' },
          })
          continue
        }

        newSettlements++
        totalNewSettlements++

        const allRefs = txns.map((t) => t.reference)
        const { data: matchedPayments } =
          allRefs.length > 0
            ? await supabase
                .from('payments')
                .select('id, paystack_reference')
                .in('paystack_reference', allRefs)
            : { data: [] }

        const paymentByRef = new Map(
          (matchedPayments ?? []).map((p) => [p.paystack_reference, p.id])
        )

        const settlementTxnRows: {
          settlement_id: string
          payment_id: string
          amount_settled: number
        }[] = []

        let hasDiscrepancy = false

        for (const txn of txns) {
          const paymentId = paymentByRef.get(txn.reference)

          if (!paymentId) {
            hasDiscrepancy = true
            Sentry.captureMessage('[Settlement Reconcile] Unmatched transaction in settlement', {
              level: 'warning',
              extra: {
                organizerId,
                settlementId: settlement.id,
                txnReference: txn.reference,
                txnAmount: txn.amount,
              },
            })
            continue
          }

          settlementTxnRows.push({
            settlement_id: newSettlement.id,
            payment_id: paymentId,
            amount_settled: (txn.amount - txn.fees) / 100,
          })
        }

        if (settlementTxnRows.length > 0) {
          await supabase
            .from('settlement_transactions')
            .upsert(settlementTxnRows, { ignoreDuplicates: true })
        }

        if (hasDiscrepancy) {
          discrepancies++
          totalDiscrepancies++
        }

        await supabase
          .from('settlements')
          .update({ status: hasDiscrepancy ? 'DISCREPANCY' : 'MATCHED' })
          .eq('id', newSettlement.id)
      }

      results.push({ organizerId, subaccountCode, newSettlements, discrepancies })
    } catch (orgErr) {
      Sentry.captureException(orgErr, {
        extra: { organizerId, context: 'settlement_reconciliation_per_organizer' },
      })
      results.push({
        organizerId,
        subaccountCode,
        newSettlements: 0,
        discrepancies: 0,
        error: String(orgErr),
      })
    }
  }

  return {
    message: 'Reconciliation complete',
    processed: paymentSettings.length,
    totalNewSettlements,
    totalDiscrepancies,
    results,
  }
}

async function fetchAllSettlements(subaccountCode: string) {
  const all: NonNullable<Awaited<ReturnType<typeof listSettlements>>['data']> = []
  let page = 1
  const perPage = 50

  while (true) {
    const { data, error } = await listSettlements(subaccountCode, perPage, page)
    if (error || !data) return null
    if (data.length === 0) break
    all.push(...data)
    if (data.length < perPage) break
    page++
  }

  return all
}

async function fetchAllSettlementTransactions(settlementId: number) {
  const all: NonNullable<Awaited<ReturnType<typeof getSettlementTransactions>>['data']> = []
  let page = 1
  const perPage = 250

  while (true) {
    const { data, error } = await getSettlementTransactions(settlementId, perPage, page)
    if (error || !data) return null
    if (data.length === 0) break
    all.push(...data)
    if (data.length < perPage) break
    page++
  }

  return all
}
