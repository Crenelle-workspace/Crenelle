'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { EmailThemePicker } from '@/components/email-theme-picker'
import { ReadOnlyPill } from '@/components/read-only-pill'
import { Info } from 'lucide-react'
import type { EmailTheme } from '@/lib/types'

export default function EmailClient({ eventId, canEdit = true }: { eventId: string; canEdit?: boolean }) {
  const [emailTheme, setEmailTheme] = useState<EmailTheme>('classic')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadTheme() {
      const supabase = createClient()
      const { data } = await supabase
        .from('events')
        .select('email_theme')
        .eq('id', eventId)
        .single()

      if (data?.email_theme) {
        setEmailTheme(data.email_theme as EmailTheme)
      }
      setLoading(false)
    }

    void loadTheme()
  }, [eventId])

  if (loading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="border-b border-border/40 pb-4">
          <h2 className="font-sans text-xl font-bold text-foreground">Email Pass Style</h2>
          <p className="font-sans text-sm text-muted-foreground mt-1">Loading email styles…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h2 className="font-sans text-xl font-bold text-foreground">Email Pass Style</h2>
          <p className="font-sans text-sm text-muted-foreground mt-1">
            Choose how ticket passes and confirmation emails look when sent to your guests.
          </p>
        </div>
        {!canEdit && (
          <ReadOnlyPill mode="preview" label="View only" />
        )}
      </div>

      {/* Helpful context linking sender name & reminders */}
      <div className="flex items-start gap-3 rounded-2xl border border-border/40 bg-card/50 px-4 py-3.5 text-xs text-muted-foreground">
        <Info className="h-4 w-4 text-copper shrink-0 mt-0.5" aria-hidden="true" />
        <p className="font-sans leading-relaxed">
          To change the sender name or reply-to email shown on these messages, visit{' '}
          <Link href="/settings/sender-profiles" className="text-copper font-semibold hover:underline">
            Email Senders
          </Link>
          . To email a reminder to everyone before doors open, use the{' '}
          <Link href={`/events/${eventId}`} className="text-copper font-semibold hover:underline">
            Send Reminder button on Overview
          </Link>
          .
        </p>
      </div>

      {/* Theme Picker Section */}
      <EmailThemePicker eventId={eventId} currentTheme={emailTheme} canEdit={canEdit} />
    </div>
  )
}
