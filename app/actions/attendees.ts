'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { sendInvitationEmail } from '@/lib/email'
import { validateEmailBlob } from '@/lib/validations/guest-import'
import { sendInvitationWhatsApp } from '@/lib/whatsapp'
import { checkRateLimitAsync } from '@/lib/rate-limit'
import {
  buildAllowanceExceededError,
  fetchEventSeatUsage,
  isFreeSeatAllowanceError,
  type SeatAllowanceExceededDetails,
} from '@/lib/seat-allowance'
import * as Sentry from '@sentry/nextjs'

export async function addAttendee(eventId: string, formData: FormData) {
  const supabase = await createClient()

  const name = formData.get('name') as string
  const phone = (formData.get('phone') as string) || null
  const email = (formData.get('email') as string) || null
  const partySize = Number(formData.get('party_size')) || 1
  const seatInfo = (formData.get('seat_info') as string) || null
  const ticketTierId = (formData.get('ticket_tier_id') as string) || null

  // Insert attendee
  const { data: attendee, error: attendeeError } = await supabase
    .from('attendees')
    .insert({
      event_id: eventId,
      name,
      phone,
      email,
      source: 'manual',
      registration_status: null
    })
    .select()
    .single()

  if (attendeeError) return { error: attendeeError.message }

  // Create invitation (the QR code record)
  const { data: invitation, error: invError } = await supabase
    .from('invitations')
    .insert({
      event_id: eventId,
      attendee_id: attendee.id,
      party_size: partySize,
      seat_info: seatInfo,
      status: 'pending',
      ticket_tier_id: ticketTierId
    })
    .select()
    .single()

  if (invError || !invitation) {
    // Clean up orphan attendee row when invitation creation fails
    await supabase.from('attendees').delete().eq('id', attendee.id)
    if (isFreeSeatAllowanceError(invError?.message)) {
      const usage = await fetchEventSeatUsage(supabase, eventId)
      return buildAllowanceExceededError(partySize, usage)
    }
    return { error: invError?.message || 'Failed to generate invitation' }
  }

  // Automatically send the invitation email/WhatsApp if details are provided
  let emailWarning: string | undefined = undefined
  let whatsappWarning: string | undefined = undefined

  if (email || phone) {
    const { data: event } = await supabase
      .from('events')
      .select('name, date, time, venue, description, banner_url')
      .eq('id', eventId)
      .single()

    if (event) {
      if (email) {
        try {
          const emailResult = await sendInvitationEmail({
            eventId,
            recipientEmail: email,
            recipientName: name,
            invitationId: invitation.id,
            event,
          })
          if (emailResult && 'error' in emailResult && emailResult.error) {
            console.error('Failed to send automated invitation email:', emailResult.error)
            emailWarning = emailResult.error
          }
        } catch (e: unknown) {
          console.error('Failed to send automated invitation email:', e)
          Sentry.captureException(e, { extra: { eventId, context: 'add_attendee_email' } })
          emailWarning = e instanceof Error ? e.message : 'Unknown email dispatch error'
        }
      }

      if (phone) {
        try {
          const whatsappResult = await sendInvitationWhatsApp({
            eventId,
            recipientPhone: phone,
            recipientName: name,
            invitationId: invitation.id,
            event,
          })
          if (whatsappResult && 'error' in whatsappResult && whatsappResult.error) {
            console.error('Failed to send automated WhatsApp invitation:', whatsappResult.error)
            whatsappWarning = whatsappResult.error
          }
        } catch (e: unknown) {
          console.error('Failed to send automated WhatsApp invitation:', e)
          Sentry.captureException(e, { extra: { eventId, context: 'add_attendee_whatsapp' } })
          whatsappWarning = e instanceof Error ? e.message : 'Unknown WhatsApp dispatch error'
        }
      }
    }
  }

  revalidatePath(`/events/${eventId}/guests`)

  const warnings: string[] = []
  if (emailWarning) warnings.push(`Email failed: ${emailWarning}`)
  if (whatsappWarning) warnings.push(`WhatsApp failed: ${whatsappWarning}`)

  if (warnings.length > 0) {
    return {
      success: true,
      warning: `Guest added, but some notifications failed to send: ${warnings.join('; ')}.`,
    }
  }

  return { success: true }
}

export async function addMultipleAttendees(eventId: string, emailsText: string, partySize: number) {
  const supabase = await createClient()

  // Validate and deduplicate using Zod-backed parser
  const { valid: uniqueEmails, invalid: invalidEntries } = validateEmailBlob(emailsText)

  if (uniqueEmails.length === 0) {
    const hint = invalidEntries.length > 0
      ? ` These entries were invalid: ${invalidEntries.slice(0, 5).join(', ')}${invalidEntries.length > 5 ? ` …and ${invalidEntries.length - 5} more` : ''}`
      : ''
    return { error: `No valid email addresses found in the input.${hint}` }
  }

  // Validate party size explicitly
  const safePartySize = Math.max(1, Math.min(50, Math.floor(partySize) || 1))

  // Pre-check free-seat allowance before importing any rows so partial batches don't occur
  const requiredSeats = uniqueEmails.length * safePartySize
  const seatUsage = await fetchEventSeatUsage(supabase, eventId)
  if (
    seatUsage &&
    !seatUsage.is_unlimited &&
    seatUsage.remaining_free_seats !== null &&
    requiredSeats > seatUsage.remaining_free_seats
  ) {
    return buildAllowanceExceededError(requiredSeats, seatUsage)
  }

  // Fetch event details to send invitation emails
  const { data: event } = await supabase
    .from('events')
    .select('name, date, time, venue, description, banner_url')
    .eq('id', eventId)
    .single()

  let addedCount = 0
  const errors: string[] = []

  // Report invalid entries upfront
  if (invalidEntries.length > 0) {
    errors.push(`Skipped ${invalidEntries.length} invalid entr${invalidEntries.length === 1 ? 'y' : 'ies'}: ${invalidEntries.slice(0, 3).join(', ')}${invalidEntries.length > 3 ? '…' : ''}`)
  }

  for (const email of uniqueEmails) {
    try {
      // Create attendee name from email prefix
      const prefix = email.split('@')[0]
      const name = prefix
        .split(/[-._+]+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ') || 'Guest'

      // Insert attendee
      const { data: attendee, error: attendeeError } = await supabase
        .from('attendees')
        .insert({
          event_id: eventId,
          name,
          email,
          source: 'imported',
          registration_status: null
        })
        .select()
        .single()

      if (attendeeError) {
        errors.push(`${email}: ${attendeeError.message}`)
        continue
      }

      // Create invitation
      const { data: invitation, error: invError } = await supabase
        .from('invitations')
        .insert({
          event_id: eventId,
          attendee_id: attendee.id,
          party_size: safePartySize,
          status: 'pending'
        })
        .select()
        .single()

      if (invError || !invitation) {
        await supabase.from('attendees').delete().eq('id', attendee.id)
        if (isFreeSeatAllowanceError(invError?.message)) {
          const latestUsage = await fetchEventSeatUsage(supabase, eventId)
          const remainingEmails = uniqueEmails.length - addedCount
          const allowanceErr = buildAllowanceExceededError(
            remainingEmails * safePartySize,
            latestUsage
          )
          if (addedCount === 0) return allowanceErr
          errors.push(allowanceErr.error)
          break
        }
        errors.push(`${email}: ${invError?.message || 'Failed to create QR invitation'}`)
        continue
      }

      addedCount++

      // Awaited. Previously detached: a Server Action's instance is frozen when it
      // returns, so the last sends in a batch were killed mid-flight and those
      // guests silently never received their pass. Awaiting also makes the throttle
      // below meaningful — it now paces actual Resend calls rather than overlapping.
      if (event) {
        try {
          await sendInvitationEmail({
            eventId,
            recipientEmail: email,
            recipientName: name,
            invitationId: invitation.id,
            event,
          })
        } catch (err) {
          console.error(`Failed to send bulk invitation to ${email}:`, err)
          Sentry.captureException(err, { extra: { eventId, email, context: 'add_multiple_attendees_email' } })
        }

        // Throttle slightly
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    } catch (e: unknown) {
      console.error(`Bulk import error for ${email}:`, e)
      Sentry.captureException(e, { extra: { eventId, email, context: 'add_multiple_attendees' } })
      errors.push(`${email}: ${e instanceof Error ? e.message : 'unknown error'}`)
    }
  }

  revalidatePath(`/events/${eventId}/guests`)

  if (errors.length > 0 && addedCount === 0) {
    return { error: `Failed to import guests: ${errors.join(', ')}` }
  }

  return {
    success: true,
    count: addedCount,
    warning: errors.length > 0 ? `Imported ${addedCount} guests, but encountered errors for: ${errors.join(', ')}` : undefined
  }
}

export async function resendAttendeePass(
  attendeeId: string,
  eventId: string
): Promise<
  | { success?: boolean; error?: string; warning?: string }
  | SeatAllowanceExceededDetails
> {
  const supabase = await createClient()

  const [{ data: attendee, error: attError }, { data: event, error: evError }] = await Promise.all([
    supabase.from('attendees').select('*').eq('id', attendeeId).eq('event_id', eventId).single(),
    supabase
      .from('events')
      .select('name, date, time, timezone, venue, description, banner_url, email_theme')
      .eq('id', eventId)
      .single(),
  ])

  if (attError || !attendee) return { error: 'Guest not found' }
  if (evError || !event) return { error: 'Event not found' }

  if (!attendee.email && !attendee.phone) {
    return { error: 'This guest has no email address or phone number on file.' }
  }

  // Find or create invitation for this guest
  let { data: invitation } = await supabase
    .from('invitations')
    .select('id, status')
    .eq('attendee_id', attendeeId)
    .eq('event_id', eventId)
    .maybeSingle()

  if (invitation?.status === 'cancelled') {
    return { error: 'Cannot resend pass for a cancelled invitation.' }
  }

  // ── Idempotency / Debounce Guard ──────────────────────────────────────────
  // Protects against rapid button double-clicks or client network retry loops.
  const resendLimit = await checkRateLimitAsync({
    key: `resend_pass:${attendeeId}`,
    limit: 1,
    windowMs: 15 * 1000, // 15-second debounce window
  })

  if (!resendLimit.allowed) {
    return {
      success: true,
      warning: 'A pass was just sent to this guest. Please wait 15 seconds before requesting another.',
    }
  }

  if (!invitation) {
    const { data: createdInv, error: createInvError } = await supabase
      .from('invitations')
      .insert({
        event_id: eventId,
        attendee_id: attendeeId,
        party_size: 1,
        status: 'active',
        ticket_tier_id: attendee.ticket_tier_id ?? null,
      })
      .select('id, status')
      .single()

    if (createInvError || !createdInv) {
      if (isFreeSeatAllowanceError(createInvError?.message)) {
        const usage = await fetchEventSeatUsage(supabase, eventId)
        return buildAllowanceExceededError(1, usage)
      }
      return { error: createInvError?.message || 'Failed to generate entry pass' }
    }
    invitation = createdInv
  }

  let emailWarning: string | undefined
  let whatsappWarning: string | undefined

  const timeBucket = Math.floor(Date.now() / 15000)
  const idempotencyKey = `resend-pass:${attendeeId}:${timeBucket}`

  await Promise.all([
    attendee.email
      ? (async () => {
          try {
            const emailResult = await sendInvitationEmail({
              eventId,
              recipientEmail: attendee.email,
              recipientName: attendee.name,
              invitationId: invitation.id,
              event,
              idempotencyKey,
            })
            if (emailResult && 'error' in emailResult && emailResult.error) {
              emailWarning = emailResult.error
            }
          } catch (e: unknown) {
            Sentry.captureException(e, { extra: { eventId, attendeeId, context: 'resend_attendee_pass_email' } })
            emailWarning = e instanceof Error ? e.message : 'Email dispatch failed'
          }
        })()
      : Promise.resolve(),
    attendee.phone
      ? (async () => {
          try {
            const whatsappResult = await sendInvitationWhatsApp({
              eventId,
              recipientPhone: attendee.phone,
              recipientName: attendee.name,
              invitationId: invitation.id,
              event,
            })
            if (whatsappResult && 'error' in whatsappResult && whatsappResult.error) {
              whatsappWarning = whatsappResult.error
            }
          } catch (e: unknown) {
            Sentry.captureException(e, { extra: { eventId, attendeeId, context: 'resend_attendee_pass_whatsapp' } })
            whatsappWarning = e instanceof Error ? e.message : 'WhatsApp dispatch failed'
          }
        })()
      : Promise.resolve(),
  ])

  if (emailWarning && (!attendee.phone || whatsappWarning)) {
    return { error: `Failed to send pass: ${emailWarning}` }
  }

  const warnings: string[] = []
  if (emailWarning) warnings.push(`Email failed: ${emailWarning}`)
  if (whatsappWarning) warnings.push(`WhatsApp failed: ${whatsappWarning}`)

  return {
    success: true,
    ...(warnings.length > 0 ? { warning: warnings.join('; ') } : {}),
  }
}

export async function updateAttendee(
  attendeeId: string,
  eventId: string,
  formData: FormData
): Promise<
  | { success?: boolean; error?: string; warning?: string }
  | SeatAllowanceExceededDetails
> {
  const supabase = await createClient()

  const name = formData.get('name') as string
  const phone = (formData.get('phone') as string) || null
  const email = (formData.get('email') as string) || null
  const shouldResendPass = formData.get('resend_pass') === 'true' || formData.get('resend_pass') === 'on'

  const { error } = await supabase
    .from('attendees')
    .update({ name, phone, email })
    .eq('id', attendeeId)

  if (error) return { error: error.message }

  // Update invitation
  const partySize = Number(formData.get('party_size')) || 1
  const seatInfo = (formData.get('seat_info') as string) || null
  const ticketTierId = (formData.get('ticket_tier_id') as string) || null

  const { error: invUpdateError } = await supabase
    .from('invitations')
    .update({
      party_size: partySize,
      seat_info: seatInfo,
      ticket_tier_id: ticketTierId
    })
    .eq('attendee_id', attendeeId)

  if (invUpdateError) {
    if (isFreeSeatAllowanceError(invUpdateError.message)) {
      const usage = await fetchEventSeatUsage(supabase, eventId)
      return buildAllowanceExceededError(partySize, usage)
    }
    return { error: invUpdateError.message }
  }

  let warning: string | undefined
  if (shouldResendPass && (email || phone)) {
    const resendResult = await resendAttendeePass(attendeeId, eventId)
    if (resendResult && 'code' in resendResult && resendResult.code === 'FREE_SEAT_ALLOWANCE_EXCEEDED') {
      return resendResult
    }
    if (resendResult?.error) {
      warning = `Guest updated, but pass delivery failed: ${resendResult.error}`
    } else if (resendResult?.warning) {
      warning = `Guest updated (${resendResult.warning})`
    }
  }

  revalidatePath(`/events/${eventId}/guests`)
  return { success: true, ...(warning ? { warning } : {}) }
}

export async function cancelAttendeeInvitation(attendeeId: string, eventId: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('invitations')
    .update({ status: 'cancelled' })
    .eq('attendee_id', attendeeId)

  if (error) return { error: error.message }

  revalidatePath(`/events/${eventId}/guests`)
  return { success: true }
}

export async function updateAttendeeTicketTier(attendeeId: string, eventId: string, ticketTierId: string | null) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('invitations')
    .update({ ticket_tier_id: ticketTierId || null })
    .eq('attendee_id', attendeeId)

  if (error) {
    if (error.message?.includes('tier_capacity_exceeded')) {
      return { error: 'Capacity exceeded for this ticket tier.' }
    }
    return { error: error.message }
  }

  revalidatePath(`/events/${eventId}/guests`)
  return { success: true }
}

