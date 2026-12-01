import { createAdminClient } from '@/lib/supabase/admin'
import { verifyTransaction } from '@/lib/paystack'
import { sendInvitationEmail } from '@/lib/email'
import { sendInvitationWhatsApp } from '@/lib/whatsapp'
import { isCapacityPurchaseReference } from '@/lib/seat-allowance'
import * as Sentry from '@sentry/nextjs'

export interface PendingVerifyResult {
  reference: string
  outcome: string
  gatewayStatus?: string
}

export interface PendingSweepSummary {
  message: string
  processed: number
  total: number
  results: PendingVerifyResult[]
}

/**
 * Verify a single ticket payment or capacity purchase reference directly with Paystack
 * and execute the corresponding atomic Postgres confirmation / failure update.
 */
export async function verifySinglePaymentByReference(
  reference: string,
  kind?: 'ticket' | 'capacity'
): Promise<PendingVerifyResult> {
  const supabase = createAdminClient()
  const isCapacity = kind ? kind === 'capacity' : isCapacityPurchaseReference(reference)

  try {
    const { data: txn, error: verifyError } = await verifyTransaction(reference)

    if (verifyError || !txn) {
      Sentry.captureMessage('[Pending Check] Paystack verify failed', {
        level: 'warning',
        extra: { reference, error: verifyError },
      })
      return { reference, outcome: 'verify_error' }
    }

    if (isCapacity) {
      if (txn.status === 'success') {
        const { data: rpcRes, error: rpcErr } = await supabase.rpc(
          'process_capacity_purchase_success',
          {
            p_reference: reference,
            p_paystack_transaction_id: txn.id,
            p_channel: txn.channel,
            p_paid_at: txn.paid_at ?? new Date().toISOString(),
            p_amount_kobo: txn.amount,
            p_paystack_fee_kobo: typeof txn.fees === 'number' ? txn.fees : null,
          }
        )
        if (rpcErr) {
          Sentry.captureException(rpcErr, {
            extra: { reference, context: 'verify_single_capacity_rpc' },
          })
          return { reference, outcome: 'rpc_error', gatewayStatus: txn.status }
        }
        return {
          reference,
          outcome: `capacity_${(rpcRes as { outcome?: string } | null)?.outcome ?? 'credited'}`,
          gatewayStatus: txn.status,
        }
      }

      if (txn.status === 'failed' || txn.status === 'abandoned') {
        await supabase
          .from('event_capacity_purchases')
          .update({
            status: txn.status === 'abandoned' ? 'abandoned' : 'failed',
            webhook_received_at: new Date().toISOString(),
          })
          .eq('paystack_reference', reference)
          .eq('status', 'pending')
        return { reference, outcome: txn.status, gatewayStatus: txn.status }
      }

      return { reference, outcome: 'still_pending', gatewayStatus: txn.status }
    }

    // Standard ticket payment path
    if (txn.status === 'success') {
      const { data: rpcResult, error: rpcError } = await supabase.rpc('process_charge_success', {
        p_reference: reference,
        p_paystack_transaction_id: txn.id,
        p_channel: txn.channel,
        p_paid_at: txn.paid_at ?? new Date().toISOString(),
        p_amount_kobo: txn.amount,
        p_paystack_fee_kobo: typeof txn.fees === 'number' ? txn.fees : null,
      })

      if (rpcError) {
        Sentry.captureException(rpcError, {
          extra: { reference, context: 'pending_check_rpc' },
        })
        return { reference, outcome: 'rpc_error', gatewayStatus: txn.status }
      }

      const result = rpcResult as {
        outcome: string
        invitation_id?: string
        attendee_id?: string
        event_id?: string
      }

      if (
        (result.outcome === 'created' || result.outcome === 'updated') &&
        result.invitation_id &&
        result.attendee_id &&
        result.event_id
      ) {
        await sendNotifications({
          supabase,
          reference,
          invitationId: result.invitation_id,
          attendeeId: result.attendee_id,
          eventId: result.event_id,
        })
      }

      return { reference, outcome: `confirmed_${result.outcome}`, gatewayStatus: txn.status }
    }

    if (txn.status === 'failed' || txn.status === 'abandoned') {
      await supabase
        .from('payments')
        .update({
          status: txn.status === 'abandoned' ? 'abandoned' : 'failed',
          webhook_received_at: new Date().toISOString(),
        })
        .eq('paystack_reference', reference)
        .eq('status', 'pending')

      return { reference, outcome: txn.status, gatewayStatus: txn.status }
    }

    return { reference, outcome: 'still_pending', gatewayStatus: txn.status }
  } catch (err) {
    Sentry.captureException(err, { extra: { reference, context: 'pending_check_per_payment' } })
    return { reference, outcome: 'error' }
  }
}

/**
 * Sweeps stuck pending payments & capacity block purchases older than 15 minutes
 * against Paystack in parallel batches of 10.
 */
export async function runPendingPaymentsSweep(): Promise<PendingSweepSummary> {
  const supabase = createAdminClient()
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()

  const [{ data: stuckPayments, error: fetchError }, { data: stuckCapPurchases }] =
    await Promise.all([
      supabase
        .from('payments')
        .select('id, paystack_reference')
        .eq('status', 'pending')
        .lt('created_at', cutoff)
        .order('created_at', { ascending: true })
        .limit(50),
      supabase
        .from('event_capacity_purchases')
        .select('id, paystack_reference')
        .eq('status', 'pending')
        .lt('created_at', cutoff)
        .order('created_at', { ascending: true })
        .limit(25),
    ])

  if (fetchError) {
    Sentry.captureException(fetchError, { extra: { context: 'pending_check_fetch' } })
    throw new Error('Failed to fetch pending payments')
  }

  const capacityResults: PendingVerifyResult[] = []
  if (stuckCapPurchases && stuckCapPurchases.length > 0) {
    const capSettled = await Promise.allSettled(
      stuckCapPurchases.map((cp) =>
        verifySinglePaymentByReference(cp.paystack_reference, 'capacity')
      )
    )
    for (const r of capSettled) {
      if (r.status === 'fulfilled') capacityResults.push(r.value)
    }
  }

  if ((!stuckPayments || stuckPayments.length === 0) && capacityResults.length === 0) {
    return {
      message: 'No stuck pending payments found',
      processed: 0,
      total: 0,
      results: [],
    }
  }

  const BATCH_SIZE = 10
  const results: PendingVerifyResult[] = []
  const batches = chunk(stuckPayments ?? [], BATCH_SIZE)

  for (const batch of batches) {
    const batchResults = await Promise.allSettled(
      batch.map((payment) => verifySinglePaymentByReference(payment.paystack_reference, 'ticket'))
    )

    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        results.push(result.value)
      } else {
        Sentry.captureException(result.reason, {
          extra: { context: 'pending_check_batch_unhandled' },
        })
        results.push({ reference: 'unknown', outcome: 'batch_error' })
      }
    }
  }

  const combined = [...results, ...capacityResults]
  return {
    message: 'Pending check complete',
    processed: combined.length,
    total: combined.length,
    results: combined,
  }
}

async function sendNotifications({
  supabase,
  reference,
  invitationId,
  attendeeId,
  eventId,
}: {
  supabase: ReturnType<typeof createAdminClient>
  reference: string
  invitationId: string
  attendeeId: string
  eventId: string
}) {
  const [{ data: eventData }, { data: attendee }] = await Promise.all([
    supabase
      .from('events')
      .select('name, date, time, venue, description, banner_url')
      .eq('id', eventId)
      .single(),
    supabase.from('attendees').select('name, email, phone').eq('id', attendeeId).single(),
  ])

  if (eventData) {
    await Promise.all([
      attendee?.email
        ? sendInvitationEmail({
            eventId,
            recipientEmail: attendee.email,
            recipientName: attendee.name,
            invitationId,
            event: eventData,
          }).catch((e) => {
            console.error('[Pending Check] invitation email failed', { reference, attendeeId }, e)
            Sentry.captureException(e, { extra: { reference, context: 'pending_check_email' } })
          })
        : Promise.resolve(),
      attendee?.phone
        ? sendInvitationWhatsApp({
            eventId,
            recipientPhone: attendee.phone,
            recipientName: attendee.name,
            invitationId,
            event: eventData,
          }).catch((e) => {
            console.error('[Pending Check] invitation WhatsApp failed', { reference, attendeeId }, e)
            Sentry.captureException(e, { extra: { reference, context: 'pending_check_whatsapp' } })
          })
        : Promise.resolve(),
    ])
  }
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size))
  }
  return chunks
}
