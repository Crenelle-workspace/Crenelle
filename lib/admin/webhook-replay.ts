import { createAdminClient } from '@/lib/supabase/admin'
import { isCapacityPurchaseReference } from '@/lib/seat-allowance'
import { sendInvitationEmail } from '@/lib/email'
import { sendInvitationWhatsApp } from '@/lib/whatsapp'
import type { PaystackWebhookEvent } from '@/lib/types'
import * as Sentry from '@sentry/nextjs'

export interface WebhookReplayResult {
  ok: boolean
  outcome?: string
  error?: string
}

/**
 * Replays a stored Paystack webhook event from `webhook_events` by ID.
 * Refuses replay when `signature_valid` is false.
 */
export async function replayPaystackWebhookEvent(
  webhookEventId: string
): Promise<WebhookReplayResult> {
  const supabase = createAdminClient()

  const { data: row, error: fetchError } = await supabase
    .from('webhook_events')
    .select('id, source, event_type, paystack_reference, raw_payload, signature_valid')
    .eq('id', webhookEventId)
    .maybeSingle()

  if (fetchError) {
    Sentry.captureException(fetchError, { extra: { webhookEventId, context: 'webhook_replay_fetch' } })
    return { ok: false, error: 'Failed to load webhook event' }
  }

  if (!row) {
    return { ok: false, error: 'Webhook event not found' }
  }

  if (!row.signature_valid) {
    return { ok: false, error: 'Cannot replay webhook with invalid signature' }
  }

  const event = row.raw_payload as PaystackWebhookEvent | null
  if (!event || !event.event || !event.data) {
    return { ok: false, error: 'Webhook payload is missing event or data fields' }
  }

  const reference = event.data.reference ?? row.paystack_reference ?? ''

  try {
    let outcome = 'ignored'

    switch (event.event) {
      case 'charge.success': {
        const { amount, channel, paid_at, id: paystackTransactionId } = event.data

        if (isCapacityPurchaseReference(reference)) {
          const { data: capRes, error: capErr } = await supabase.rpc(
            'process_capacity_purchase_success',
            {
              p_reference: reference,
              p_paystack_transaction_id: paystackTransactionId,
              p_channel: channel,
              p_paid_at: paid_at ?? new Date().toISOString(),
              p_amount_kobo: amount,
              p_paystack_fee_kobo: typeof event.data.fees === 'number' ? event.data.fees : null,
            }
          )
          if (capErr) throw new Error(capErr.message)
          outcome = `capacity_${(capRes as { outcome?: string } | null)?.outcome ?? 'processed'}`
        } else {
          const { data: rpcRes, error: rpcErr } = await supabase.rpc('process_charge_success', {
            p_reference: reference,
            p_paystack_transaction_id: paystackTransactionId,
            p_channel: channel,
            p_paid_at: paid_at ?? new Date().toISOString(),
            p_amount_kobo: amount,
            p_paystack_fee_kobo: typeof event.data.fees === 'number' ? event.data.fees : null,
          })
          if (rpcErr) throw new Error(rpcErr.message)

          const result = rpcRes as {
            outcome: string
            invitation_id?: string | null
            attendee_id?: string | null
            event_id?: string | null
          }
          outcome = result.outcome

          if (
            (result.outcome === 'created' || result.outcome === 'updated') &&
            result.invitation_id &&
            result.attendee_id &&
            result.event_id
          ) {
            await dispatchReplayNotifications(
              supabase,
              reference,
              result.invitation_id,
              result.attendee_id,
              result.event_id
            )
          } else if (result.outcome === 'already_processed' && result.attendee_id && result.event_id) {
            const [{ data: existingInv }, { data: attendee }] = await Promise.all([
              supabase
                .from('invitations')
                .select('id')
                .eq('attendee_id', result.attendee_id)
                .eq('event_id', result.event_id)
                .maybeSingle(),
              supabase
                .from('attendees')
                .select('email')
                .eq('id', result.attendee_id)
                .maybeSingle(),
            ])
            if (existingInv?.id && attendee?.email) {
              const { data: existingLog } = await supabase
                .from('email_logs')
                .select('id')
                .eq('event_id', result.event_id)
                .eq('email_type', 'invitation')
                .ilike('recipient_email', attendee.email)
                .maybeSingle()
              if (!existingLog) {
                await dispatchReplayNotifications(
                  supabase,
                  reference,
                  existingInv.id,
                  result.attendee_id,
                  result.event_id
                )
              }
            }
          }
        }
        break
      }

      case 'charge.failed': {
        if (isCapacityPurchaseReference(reference)) {
          await supabase
            .from('event_capacity_purchases')
            .update({ status: 'failed', webhook_received_at: new Date().toISOString() })
            .eq('paystack_reference', reference)
            .eq('status', 'pending')
        } else {
          await supabase
            .from('payments')
            .update({ status: 'failed', webhook_received_at: new Date().toISOString() })
            .eq('paystack_reference', reference)
            .eq('status', 'pending')
        }
        outcome = 'charge_failed_applied'
        break
      }

      case 'refund.processed': {
        if (isCapacityPurchaseReference(reference)) {
          const { error: refundErr } = await supabase.rpc('process_capacity_purchase_refund', {
            p_reference: reference,
          })
          if (refundErr) throw new Error(refundErr.message)
          outcome = 'capacity_refunded'
        } else {
          const { data: payment } = await supabase
            .from('payments')
            .select('id, attendee_id, event_id, status')
            .eq('paystack_reference', reference)
            .maybeSingle()

          if (payment && payment.status !== 'refunded') {
            await supabase
              .from('payments')
              .update({ status: 'refunded', webhook_received_at: new Date().toISOString() })
              .eq('paystack_reference', reference)

            if (payment.attendee_id && payment.event_id) {
              await supabase
                .from('invitations')
                .update({ payment_status: 'refunded' })
                .eq('attendee_id', payment.attendee_id)
                .eq('event_id', payment.event_id)
            }
          }
          outcome = 'refund_applied'
        }
        break
      }

      case 'charge.dispute.create': {
        const { data: payment } = await supabase
          .from('payments')
          .select('id, attendee_id, event_id, status')
          .eq('paystack_reference', reference)
          .maybeSingle()

        if (payment && payment.status !== 'disputed') {
          await supabase
            .from('payments')
            .update({ status: 'disputed', webhook_received_at: new Date().toISOString() })
            .eq('paystack_reference', reference)
          if (payment.attendee_id && payment.event_id) {
            await supabase
              .from('invitations')
              .update({ payment_status: 'disputed' })
              .eq('attendee_id', payment.attendee_id)
              .eq('event_id', payment.event_id)
          }
        }
        outcome = 'dispute_create_applied'
        break
      }

      case 'charge.dispute.resolve': {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const resolution = (event.data as any).resolution as string | undefined
        const merchantWon = resolution === 'merchant-won'
        const newStatus = merchantWon ? 'paid' : 'disputed'

        const { data: payment } = await supabase
          .from('payments')
          .select('id, attendee_id, event_id')
          .eq('paystack_reference', reference)
          .maybeSingle()

        if (payment) {
          await supabase
            .from('payments')
            .update({ status: newStatus, webhook_received_at: new Date().toISOString() })
            .eq('paystack_reference', reference)
          if (payment.attendee_id && payment.event_id) {
            await supabase
              .from('invitations')
              .update({ payment_status: newStatus })
              .eq('attendee_id', payment.attendee_id)
              .eq('event_id', payment.event_id)
          }
        }
        outcome = `dispute_resolved_${newStatus}`
        break
      }

      default:
        outcome = `acknowledged_${event.event}`
        break
    }

    await supabase
      .from('webhook_events')
      .update({
        processed: true,
        processed_at: new Date().toISOString(),
        processing_error: null,
      })
      .eq('id', webhookEventId)

    return { ok: true, outcome }
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : String(err)
    await supabase
      .from('webhook_events')
      .update({
        processing_error: errMessage,
      })
      .eq('id', webhookEventId)
    Sentry.captureException(err, { extra: { webhookEventId, reference, context: 'webhook_replay' } })
    return { ok: false, error: errMessage }
  }
}

async function dispatchReplayNotifications(
  supabase: ReturnType<typeof createAdminClient>,
  reference: string,
  invitationId: string,
  attendeeId: string,
  eventId: string
) {
  const [{ data: eventData }, { data: attendee }] = await Promise.all([
    supabase
      .from('events')
      .select('name, date, time, venue, description, banner_url')
      .eq('id', eventId)
      .single(),
    supabase.from('attendees').select('name, email, phone').eq('id', attendeeId).single(),
  ])

  if (!eventData) return

  await Promise.all([
    attendee?.email
      ? sendInvitationEmail({
          eventId,
          recipientEmail: attendee.email,
          recipientName: attendee.name,
          invitationId,
          event: eventData,
        }).catch((e) => {
          console.error('[Webhook Replay] email failed', { reference, attendeeId }, e)
          Sentry.captureException(e, { extra: { reference, context: 'webhook_replay_email' } })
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
          console.error('[Webhook Replay] WhatsApp failed', { reference, attendeeId }, e)
          Sentry.captureException(e, { extra: { reference, context: 'webhook_replay_whatsapp' } })
        })
      : Promise.resolve(),
  ])
}
