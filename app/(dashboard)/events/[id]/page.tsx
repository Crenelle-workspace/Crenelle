'use client'

import { useState, useEffect, useRef, useTransition } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Pencil, Trash2, Save, X, Copy, Check, Lock, Globe, Mail, Send, Image as ImageIcon, TrendingUp, Loader2 } from 'lucide-react'
import { updateEvent, deleteEvent } from '@/app/actions/events'
import { sendReminderEmails } from '@/app/actions/registrations'
import { Button } from '@/components/ui/button'
import { DeleteEventDialog } from '@/components/delete-event-dialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { createClient } from '@/lib/supabase/client'
import { fieldCls, labelCls } from '@/lib/form-styles'
import { formatEventTime } from '@/lib/date-time'
import { toast } from 'sonner'
import { AgendaEditor } from '@/components/event-editor/AgendaEditor'
import { SpeakerEditor } from '@/components/event-editor/SpeakerEditor'
import { FAQEditor } from '@/components/event-editor/FAQEditor'
import { RegistrationQuestionsEditor } from '@/components/event-editor/RegistrationQuestionsEditor'
import { DescriptionEditor } from '@/components/event-editor/DescriptionEditor'
import type { Event, AgendaItem, SpeakerInfo, FAQItem, RegistrationQuestion, SenderProfile } from '@/lib/types'
import { EventBannerInput } from '@/components/event-banner-input'
import { getOptimizedBannerUrl } from '@/lib/images'
import { EventStatusBadge } from './event-status-badge'
import { ReadOnlyPill } from '@/components/read-only-pill'
import { Skeleton } from '@/components/ui/skeleton'
import { SeatAllowanceCard } from '@/components/capacity/seat-allowance-card'
import { ProPackCard } from '@/components/capacity/pro-pack-card'

export default function EventOverviewPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [event, setEvent] = useState<Event | null>(null)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [editEventType, setEditEventType] = useState<'closed' | 'open'>('closed')
  const [editTimezone, setEditTimezone] = useState('Africa/Lagos')
  const [showTzPicker, setShowTzPicker] = useState(false)
  const [copiedRegLink, setCopiedRegLink] = useState(false)
  const isSubmitting = useRef(false)
  const copyTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Rich description detail state
  const [editAgenda, setEditAgenda] = useState<AgendaItem[]>([])
  const [editSpeakers, setEditSpeakers] = useState<SpeakerInfo[]>([])
  const [editFaqs, setEditFaqs] = useState<FAQItem[]>([])
  const [editRegistrationQuestions, setEditRegistrationQuestions] = useState<RegistrationQuestion[]>([])

  // Reminder dialog state
  const [reminderOpen, setReminderOpen] = useState(false)
  const [reminderMessage, setReminderMessage] = useState('')
  const [sendingReminder, setSendingReminder] = useState(false)
  const [updateNoticeInfo, setUpdateNoticeInfo] = useState<{
    changedFields: string[]
    guestCount: number
  } | null>(null)

  // Registration counts for open events
  const [regCounts, setRegCounts] = useState({ pending: 0, accepted: 0, rejected: 0 })
  const [canEdit, setCanEdit] = useState(false)
  const [canRemind, setCanRemind] = useState(false)
  const [role, setRole] = useState<'owner' | 'co_organiser' | 'scanner_manager' | 'viewer' | null>(null)

  // Revenue summary (paid tickets)
  const [revenue, setRevenue] = useState<{
    totalKobo: number
    paidCount: number
    pendingCount: number
  } | null>(null)

  // Sender Profiles state
  const [profilesList, setProfilesList] = useState<SenderProfile[]>([])
  const [editSenderProfileId, setEditSenderProfileId] = useState<string>('')

  const editingRef = useRef(editing)
  useEffect(() => {
    editingRef.current = editing
  }, [editing])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const capStatus = url.searchParams.get('capacity')
    if (!capStatus) return

    const seatsParam = url.searchParams.get('seats')
    if (capStatus === 'success') {
      const added = seatsParam ? Number(seatsParam) : 0
      toast.success(
        added > 0
          ? `+${added.toLocaleString('en-NG')} confirmed guest spaces added to this event!`
          : 'Additional seat capacity unlocked!'
      )
    } else if (capStatus === 'pending') {
      toast.info('Capacity payment is processing — seats will unlock automatically once confirmed.')
    } else if (capStatus === 'failed' || capStatus === 'error') {
      toast.error('Capacity upgrade payment was not completed.')
    }

    url.searchParams.delete('capacity')
    url.searchParams.delete('seats')
    window.history.replaceState({}, '', url.pathname + url.search + url.hash)
  }, [])

  useEffect(() => {
    const supabase = createClient()

    async function loadEvent() {
      const { data } = await supabase.from('events').select('*').eq('id', id).single()
      if (data) {
        setEvent(data)

        // Resolve current user to check if they are the owner or co-host member
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          if (data.organizer_id === user.id) {
            setCanEdit(true)
            setCanRemind(true)
            setRole('owner')
          } else {
            const { data: member } = await supabase
              .from('event_members')
              .select('role')
              .eq('event_id', id)
              .eq('member_id', user.id)
              .maybeSingle()

            const memberRole = member?.role as 'co_organiser' | 'scanner_manager' | 'viewer' | undefined
            if (memberRole) {
              setRole(memberRole)
              setCanEdit(false)
              setCanRemind(memberRole === 'co_organiser')
            }
          }
        }

        // Do not overwrite active form edits if the user is currently editing
        if (!editingRef.current) {
          setEditEventType(data.event_type || 'closed')
          setEditTimezone(data.timezone || 'Africa/Lagos')
          setEditSenderProfileId(data.sender_profile_id || '')
          setEditAgenda(data.agenda || [])
          setEditSpeakers(data.speakers || [])
          setEditFaqs(data.faqs || [])
          setEditRegistrationQuestions((data.registration_questions as RegistrationQuestion[]) || [])
        }
      }
    }

    async function loadProfiles() {
      const { data } = await supabase
        .from('sender_profiles')
        .select('*')
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true })
      if (data) setProfilesList(data)
    }

    async function loadRegCounts() {
      const { data } = await supabase
        .from('attendees')
        .select('registration_status')
        .eq('event_id', id)
        .eq('source', 'public_registration')
      if (data) {
        setRegCounts({
          pending: data.filter(r => r.registration_status === 'pending').length,
          accepted: data.filter(r => r.registration_status === 'accepted').length,
          rejected: data.filter(r => r.registration_status === 'rejected').length,
        })
      }
    }

    loadEvent()
    loadProfiles()
    loadRegCounts()

    // Load revenue summary for paid events
    async function loadRevenue() {
      const { data } = await supabase
        .from('payments')
        .select('amount_kobo, organiser_amount_kobo, status')
        .eq('event_id', id)
      if (data && data.length > 0) {
        const paid = data.filter((p) => p.status === 'paid')
        const pending = data.filter((p) => p.status === 'pending')
        setRevenue({
          totalKobo: paid.reduce((sum, p) => sum + (p.organiser_amount_kobo ?? p.amount_kobo ?? 0), 0),
          paidCount: paid.length,
          pendingCount: pending.length,
        })
      }
    }
    loadRevenue()

    // Realtime subscription below drives updates; poll is a slow safety net (was 10s).
    const poll = setInterval(() => { loadEvent(); loadRegCounts() }, 60000)

    const channel = supabase
      .channel(`event-detail-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'events', filter: `id=eq.${id}` }, () => loadEvent())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendees', filter: `event_id=eq.${id}` }, () => loadRegCounts())
      .subscribe()

    return () => {
      clearInterval(poll)
      supabase.removeChannel(channel)
    }
  }, [id])

  if (!event) return (
    <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-pulse">
      {/* Left Column Skeleton */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-6">
        <div className="brutalist-card">
          {/* Card header */}
          <div className="flex items-center justify-between mb-8 pb-6 border-b-2 border-foreground/20">
            <Skeleton className="h-4 w-28" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-9 w-20" />
            </div>
          </div>

          {/* Data rows skeleton */}
          <div className="flex flex-col gap-6">
            {[
              { label: "EVENT_NAME", width: "w-3/4 h-8" },
              { label: "EVENT_TYPE", width: "w-24 h-5" },
              { label: "DATE", width: "w-48 h-5" },
              { label: "TIME", width: "w-36 h-5" },
              { label: "VENUE", width: "w-56 h-5" },
              { label: "CAPACITY", width: "w-28 h-5" },
              { label: "STATUS", width: "w-24 h-6" },
              { label: "DESCRIPTION", width: "w-full h-12" },
            ].map((row, i) => (
              <div key={i} className="flex flex-col sm:flex-row sm:gap-6">
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground/70 sm:w-36 shrink-0 mb-1 sm:mb-0 sm:pt-1">
                  {row.label}
                </div>
                <div className="flex-1">
                  <Skeleton className={row.width} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column (Banner frame) Skeleton */}
      <div className="lg:col-span-5 xl:col-span-4 space-y-6">
        <div className="brutalist-card p-0 overflow-hidden">
          <div className="border-b-2 border-foreground/20 p-4 bg-foreground/5">
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="aspect-video w-full bg-foreground/5 p-6 flex items-center justify-center">
            <Skeleton className="w-full h-full" />
          </div>
        </div>
      </div>
    </div>
  )

  async function handleUpdate(formData: FormData) {
    if (isSubmitting.current) return
    isSubmitting.current = true
    setLoading(true)

    const prevDate = event?.date ?? ''
    const prevTime = event?.time ?? null
    const prevVenue = (event?.venue ?? '').trim()

    const newName = (formData.get('name') as string) || event?.name || 'the event'
    const newDate = (formData.get('date') as string) || ''
    const newTime = (formData.get('time') as string) || null
    const newVenue = ((formData.get('venue') as string) || '').trim()

    const result = await updateEvent(id, formData)
    if (result?.error) {
      setError(result.error)
    } else {
      setEditing(false)
      toast.success('Event details updated')

      // Refresh local event state immediately
      const supabase = createClient()
      const { data: updatedEvent } = await supabase.from('events').select('*').eq('id', id).single()
      if (updatedEvent) setEvent(updatedEvent)
      router.refresh()

      // Check if critical schedule/location fields changed while confirmed guests exist
      const changedFields: string[] = []
      if (newDate && prevDate && newDate !== prevDate) changedFields.push('date')
      if (newTime !== prevTime) changedFields.push('time')
      if (newVenue && prevVenue && newVenue !== prevVenue) changedFields.push('venue')

      if (changedFields.length > 0) {
        const { count } = await supabase
          .from('invitations')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', id)
          .neq('status', 'cancelled')

        if (count && count > 0) {
          setUpdateNoticeInfo({ changedFields, guestCount: count })
          setReminderMessage(
            `Important update: The ${changedFields.join(' & ')} for ${newName} has been updated. Please review the updated event schedule and venue details below — your existing QR entry pass remains valid.`
          )
          setReminderOpen(true)
        }
      }
    }
    setLoading(false)
    isSubmitting.current = false
  }

  function handleStartEditing() {
    if (!canEdit) return
    if (event) {
      setEditEventType(event.event_type || 'closed')
      setEditTimezone(event.timezone || 'Africa/Lagos')
      setEditSenderProfileId(event.sender_profile_id || '')
      setEditAgenda(event.agenda || [])
      setEditSpeakers(event.speakers || [])
      setEditFaqs(event.faqs || [])
      setEditRegistrationQuestions((event.registration_questions as RegistrationQuestion[]) || [])
    }
    setEditing(true)
  }

  function handleDelete() {
    setDeleteOpen(true)
  }

  function copyRegistrationLink() {
    if (!event?.registration_slug) return
    navigator.clipboard.writeText(`${window.location.origin}/register/${event.registration_slug}`)
    setCopiedRegLink(true)
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
    copyTimeoutRef.current = setTimeout(() => setCopiedRegLink(false), 2000)
    toast.success('Registration link copied')
  }

  async function handleSendReminder() {
    setSendingReminder(true)
    const result = await sendReminderEmails(id, reminderMessage)
    if (result?.error) {
      toast.error(result.error)
    } else {
      if (result.warning) {
        toast.warning(result.warning)
      } else {
        toast.success(`Reminder sent to ${result.count} guest${result.count !== 1 ? 's' : ''}`)
      }
      setReminderOpen(false)
      setReminderMessage('')
    }
    setSendingReminder(false)
  }

  if (editing) {
    return (
      <div className="max-w-2xl">
        <div className="mb-8">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-copper mb-1.5">Edit Event</p>
          <h2 className="font-sans text-3xl font-bold text-foreground">Edit Event Details</h2>
        </div>

        <form action={handleUpdate} className="bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl p-8 shadow-xl flex flex-col gap-6">
          {error && (
            <div role="alert" aria-live="assertive" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 rounded-r-xl font-sans text-xs text-red-600 dark:text-red-400 font-medium leading-relaxed">
              ⚠ {error}
            </div>
          )}

          {/* Event Type */}
          <div className="flex flex-col gap-2">
            <span className={labelCls}>Event Access Type</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setEditEventType('closed')}
                className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all ${
                  editEventType === 'closed'
                    ? 'border-copper bg-copper/10 text-foreground'
                    : 'border-border/40 text-foreground/60 hover:border-border/70'
                }`}
              >
                <Lock className={`h-4 w-4 shrink-0 ${editEventType === 'closed' ? 'text-copper' : ''}`} />
                <span className="font-sans text-sm font-semibold leading-none">Invite-Only</span>
              </button>
              <button
                type="button"
                onClick={() => setEditEventType('open')}
                className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all ${
                  editEventType === 'open'
                    ? 'border-copper bg-copper/10 text-foreground'
                    : 'border-border/40 text-foreground/60 hover:border-border/70'
                }`}
              >
                <Globe className={`h-4 w-4 shrink-0 ${editEventType === 'open' ? 'text-copper' : ''}`} />
                <span className="font-sans text-sm font-semibold leading-none">Public Event</span>
              </button>
            </div>
            <input type="hidden" name="event_type" value={editEventType} />
            {event.registration_slug && editEventType === 'open' && (
              <input type="hidden" name="registration_slug" value={event.registration_slug} />
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-name" className={labelCls}>Event Name *</label>
            <input id="ev-name" name="name" defaultValue={event.name} required className={fieldCls} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="ev-date" className={labelCls}>Date *</label>
              <input
                id="ev-date"
                name="date"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                defaultValue={event.date}
                required
                className={fieldCls}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="ev-time" className={labelCls}>Time</label>
              <input id="ev-time" name="time" type="time" defaultValue={event.time ?? ''} className={fieldCls} />
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-[9px] uppercase tracking-widest text-foreground/40">
                  Timezone: {editTimezone}
                </span>
                <button
                  type="button"
                  onClick={() => setShowTzPicker((v) => !v)}
                  className="font-mono text-[9px] uppercase tracking-widest text-signal/70 hover:text-signal underline underline-offset-2 transition-colors"
                >
                  {showTzPicker ? 'close' : 'change?'}
                </button>
              </div>
              {showTzPicker && (
                <select
                  value={editTimezone}
                  onChange={(e) => setEditTimezone(e.target.value)}
                  className={`${fieldCls} text-xs`}
                  aria-label="Event timezone"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              )}
              <input type="hidden" name="timezone" value={editTimezone} />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-venue" className={labelCls}>Venue *</label>
            <input id="ev-venue" name="venue" defaultValue={event.venue} required className={fieldCls} />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-capacity" className={labelCls}>Capacity</label>
            <input id="ev-capacity" name="capacity" type="number" min="1" defaultValue={event.capacity ?? ''} className={fieldCls} />
          </div>

          {editEventType === 'open' && (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="ev-max-reg" className={labelCls}>Max Registrations</label>
                <input
                  id="ev-max-reg"
                  name="max_registrations"
                  type="number"
                  min="1"
                  defaultValue={event.max_registrations ?? ''}
                  placeholder="Leave empty for unlimited"
                  className={fieldCls}
                />
              </div>

              <div className="flex items-center gap-3 py-1">
                <input
                  id="ev-auto-approve"
                  name="auto_approve_registrations"
                  type="checkbox"
                  value="true"
                  defaultChecked={event.auto_approve_registrations ?? false}
                  className="h-4 w-4 rounded border-border text-copper focus:ring-copper cursor-pointer"
                />
                <div>
                  <label htmlFor="ev-auto-approve" className="font-sans text-xs font-bold text-foreground cursor-pointer">
                    Auto-Approve Registrations
                  </label>
                  <p className="font-sans text-[11px] text-muted-foreground">
                    Automatically accept new public registrations upon submission and issue digital entry pass cards.
                  </p>
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-status" className={labelCls}>Status</label>
            <select
              id="ev-status"
              name="status"
              defaultValue={event.status}
              className={`${fieldCls} appearance-none cursor-pointer`}
            >
              <option value="draft">Draft — being set up, scanning closed</option>
              <option value="published">Published — ready, scanning closed</option>
              <option value="live">Live — scanning open for ushers</option>
              <option value="ended">Ended — event over, scanning blocked</option>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-location-url" className={labelCls}>Google Maps / Location Link</label>
            <input
              id="ev-location-url"
              name="location_url"
              defaultValue={event.location_url ?? ''}
              placeholder="https://maps.google.com/..."
              className={fieldCls}
            />
          </div>

          <EventBannerInput defaultValue={event.banner_url} />

          {/* Sending Identity (Sender Profile) */}
          <div className="flex flex-col gap-2">
            <label htmlFor="ev-sender-profile" className={labelCls}>Sending Identity</label>
            <select
              id="ev-sender-profile"
              name="sender_profile_id"
              value={editSenderProfileId}
              onChange={(e) => setEditSenderProfileId(e.target.value)}
              className={`${fieldCls} appearance-none cursor-pointer`}
            >
              <option value="">
                {profilesList.find((p) => p.is_default)
                  ? `Default — ${profilesList.find((p) => p.is_default)?.display_name}`
                  : 'Use account default'}
              </option>
              {profilesList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name} ({p.reply_to}){p.is_default ? ' — default' : ''}
                </option>
              ))}
            </select>
            <p className="font-sans text-[11px] text-muted-foreground">
              Which brand or organisation sends emails for this event
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-desc" className={labelCls}>Event Overview & Description</label>
            <DescriptionEditor
              name="description"
              defaultValue={event.description ?? ''}
            />
          </div>

          {/* Agenda, Speakers, FAQs Editors */}
          <AgendaEditor agenda={editAgenda} onChange={setEditAgenda} />
          <input type="hidden" name="agenda" value={JSON.stringify(editAgenda)} />

          <SpeakerEditor speakers={editSpeakers} onChange={setEditSpeakers} />
          <input type="hidden" name="speakers" value={JSON.stringify(editSpeakers)} />

          <FAQEditor faqs={editFaqs} onChange={setEditFaqs} />
          <input type="hidden" name="faqs" value={JSON.stringify(editFaqs)} />

          {editEventType === 'open' && (
            <>
              <RegistrationQuestionsEditor
                questions={editRegistrationQuestions}
                onChange={setEditRegistrationQuestions}
              />
              <input
                type="hidden"
                name="registration_questions"
                value={JSON.stringify(editRegistrationQuestions)}
              />
            </>
          )}

          <div className="flex gap-3 pt-2 border-t-2 border-foreground/10">
            <Button type="submit" variant="signal" disabled={loading} className="gap-2 h-12 px-6 text-sm">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {loading ? 'SAVING...' : 'SAVE CHANGES'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)} className="gap-2 h-12 px-6 text-sm text-foreground/70 hover:text-foreground">
              <X className="h-4 w-4" aria-hidden="true" />
              CANCEL
            </Button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-6">
        <div className="brutalist-card">
        {/* Card header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-8 pb-6 border-b border-border/40">
          <div className="flex items-center gap-3">
            <p className="font-sans text-xs font-semibold text-muted-foreground uppercase tracking-wider">Event Details</p>
            {!canEdit && role && (
              <ReadOnlyPill mode="read-only" label="OVERVIEW // READ-ONLY" />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canRemind ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setReminderOpen(true)}
                className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground border border-border/40 rounded-full h-9 px-3 sm:px-4"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Remind
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled
                title="Broadcast reminders restricted: Requires Co-Organiser or Owner permissions"
                className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground/60 border border-border/40 rounded-full h-9 px-3 sm:px-4 cursor-not-allowed opacity-60 select-none"
              >
                <Lock className="h-3 w-3 text-copper" aria-hidden="true" />
                Remind
              </Button>
            )}
            {canEdit ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleStartEditing}
                className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground border border-border/40 rounded-full h-9 px-3 sm:px-4"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled
                title="Event editing is restricted to the primary organizer"
                className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground/60 border border-border/40 rounded-full h-9 px-3 sm:px-4 cursor-not-allowed opacity-60 select-none"
              >
                <Lock className="h-3 w-3 text-copper" aria-hidden="true" />
                Edit
              </Button>
            )}
            {canEdit && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-red-500 hover:bg-red-500/10 border border-red-500/20 rounded-full h-9 px-3 sm:px-4"
                aria-label={`Delete event ${event.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Data rows */}
        <dl className="flex flex-col gap-6">
          <Row label="Event Name" value={<span className="font-sans text-2xl sm:text-3xl font-bold text-foreground">{event.name}</span>} />
          <Row
            label="Event Type"
            value={
              <span className="inline-flex items-center gap-2">
                {event.event_type === 'open' ? <Globe className="h-4 w-4 text-copper" /> : <Lock className="h-4 w-4 text-muted-foreground" />}
                <span className="font-sans text-sm font-semibold text-foreground">
                  {event.event_type === 'open' ? 'Public Event' : 'Invite-Only'}
                </span>
              </span>
            }
          />
          <Row label="Date" value={new Date(event.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} />
          {event.time && <Row label="Time" value={`${formatEventTime(event.time)} (${event.timezone || 'Africa/Lagos'})`} />}
          <Row label="Venue" value={event.venue} />
          {event.capacity && <Row label="Capacity" value={`${event.capacity} people`} />}
          <Row
            label="Status"
            value={
              <EventStatusBadge
                eventId={id}
                eventName={event.name}
                initialStatus={event.status}
                canEdit={canEdit}
                variant="overview"
              />
            }
          />
          {event.description && <Row label="Description" value={event.description} />}
        </dl>
      </div>

      {/* Registration link for open events */}
      {event.event_type === 'open' && event.registration_slug && (
        <div className="brutalist-card">
          <div className="flex items-center justify-between mb-4 pb-4 border-b border-border/40">
            <p className="font-sans text-xs font-semibold text-copper uppercase tracking-wider">Public Registration Link</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={copyRegistrationLink}
              className="gap-2 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground border border-border/40 rounded-full h-8 px-3"
            >
              {copiedRegLink ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy Link
                </>
              )}
            </Button>
          </div>
          <p className="font-sans text-xs text-muted-foreground break-all mb-4">
            {typeof window !== 'undefined' && `${window.location.origin}/register/${event.registration_slug}`}
          </p>

          {/* Registration stats */}
          <div className="grid grid-cols-3 gap-px bg-border/40 rounded-xl overflow-hidden">
            <div className="bg-background p-3 text-center">
              <p className="font-sans text-xl font-bold text-copper">{regCounts.pending}</p>
              <p className="font-sans text-xs font-medium text-muted-foreground">Pending</p>
            </div>
            <div className="bg-background p-3 text-center">
              <p className="font-sans text-xl font-bold text-emerald-600 dark:text-emerald-400">{regCounts.accepted}</p>
              <p className="font-sans text-xs font-medium text-muted-foreground">Accepted</p>
            </div>
            <div className="bg-background p-3 text-center">
              <p className="font-sans text-xl font-bold text-red-600 dark:text-red-400">{regCounts.rejected}</p>
              <p className="font-sans text-xs font-medium text-muted-foreground">Rejected</p>
            </div>
          </div>

          {event.max_registrations && (
            <p className="font-mono text-[10px] text-foreground/40 uppercase tracking-widest mt-3">
              Registration cap: {event.max_registrations} total
            </p>
          )}
        </div>
      )}

      {/* ── Delete Confirmation Dialog ── */}
      <DeleteEventDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        eventName={event?.name}
        isPending={isPending}
        onConfirm={() => {
          startTransition(async () => {
            await deleteEvent(id)
            setDeleteOpen(false)
          })
        }}
      />

      {/* ── Reminder Dialog ── */}
      <Dialog
        open={reminderOpen}
        onOpenChange={(open) => {
          setReminderOpen(open)
          if (!open) setUpdateNoticeInfo(null)
        }}
      >
        <DialogContent className="bg-background border-2 border-foreground/20 max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl uppercase text-foreground">
              {updateNoticeInfo ? 'Notify Confirmed Guests?' : 'Send Reminder'}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-5 mt-2">
            {updateNoticeInfo ? (
              <div className="border-l-4 border-copper bg-copper/10 p-3.5 rounded-r-xl">
                <p className="font-sans text-xs font-bold text-foreground mb-1">
                  Event {updateNoticeInfo.changedFields.join(' & ')} updated
                </p>
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  You have <span className="font-bold text-foreground">{updateNoticeInfo.guestCount}</span> confirmed guest{updateNoticeInfo.guestCount === 1 ? '' : 's'} with previously issued passes. Send them an updated pass email now so they have the new details?
                </p>
              </div>
            ) : (
              <p className="font-mono text-[10px] uppercase tracking-widest text-foreground/60 leading-relaxed">
                Send a reminder email with event details and QR entry pass to all confirmed guests.
              </p>
            )}

            <div className="flex flex-col gap-2">
              <label htmlFor="overview-reminder-msg" className={labelCls}>Custom Message (optional)</label>
              <textarea
                id="overview-reminder-msg"
                value={reminderMessage}
                onChange={(e) => setReminderMessage(e.target.value)}
                placeholder="e.g. We can't wait to see you! Remember to arrive by 4pm..."
                rows={4}
                className={`${fieldCls} resize-none`}
              />
            </div>

            <div className="flex items-center gap-2">
              {updateNoticeInfo && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-12 px-4 text-xs font-semibold border border-border/40"
                  disabled={sendingReminder}
                  onClick={() => {
                    setReminderOpen(false)
                    setUpdateNoticeInfo(null)
                  }}
                >
                  Skip for Now
                </Button>
              )}
              <Button
                variant="signal"
                className="flex-1 h-12 text-sm gap-2"
                disabled={sendingReminder}
                onClick={handleSendReminder}
              >
                {sendingReminder ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    SENDING...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    {updateNoticeInfo ? 'SEND UPDATE EMAILS →' : 'SEND REMINDERS →'}
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      </div> {/* End Left Column */}

      {/* Right Column (Banner frame) */}
      <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-8 space-y-6 print:hidden">
        <div className="brutalist-card p-0 overflow-hidden group">
          <div className="border-b-2 border-foreground/20 p-4 bg-foreground/5">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-foreground/70">EVENT_BANNER // ATTACHMENT</p>
          </div>
          {event.banner_url ? (
            <div className="aspect-video w-full overflow-hidden bg-void/50 relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getOptimizedBannerUrl(event.banner_url, 'web')}
                alt={`${event.name} Banner`}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center border-dashed border-2 border-foreground/15 m-6 p-6 text-center select-none bg-void/5">
              <ImageIcon className="h-8 w-8 text-foreground/30 mb-2" />
              <p className="font-mono text-[10px] uppercase tracking-widest text-foreground/50 font-bold">
                NO_BANNER_ATTACHED
              </p>
              <p className="font-mono text-[9px] uppercase tracking-wide text-foreground/40 mt-2 max-w-55 leading-relaxed">
                Click Edit above to upload a banner for emails and event pages.
              </p>
            </div>
          )}
        </div>

        {/* ── Free / Complimentary Seat Allowance Card (Organizers & Co-Organizers) ── */}
        {(role === 'owner' || role === 'co_organiser') && (
          <>
            <SeatAllowanceCard
              eventId={id}
              variant="card"
              refreshSignal={(event.purchased_free_seats ?? 0) + regCounts.accepted}
            />
            <ProPackCard
              entitlement={event.feature_entitlement}
              eventName={event.name}
            />
          </>
        )}

        {/* ── Revenue Summary Card (only when paid tickets exist) ── */}
        {(role === 'scanner_manager' || role === 'viewer') ? (
          <div className="brutalist-card">
            <div className="flex items-center justify-between mb-4 pb-4 border-b-2 border-foreground/10">
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">REVENUE_SUMMARY</p>
              <Lock className="h-3.5 w-3.5 text-copper" />
            </div>
            <p className="font-sans text-xs text-muted-foreground leading-relaxed">
              Financial and revenue metrics are restricted to Organizers and Co-Organizers.
            </p>
          </div>
        ) : revenue && revenue.paidCount > 0 ? (
          <div className="brutalist-card">
            <div className="flex items-center justify-between mb-4 pb-4 border-b-2 border-foreground/10">
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-copper">REVENUE_SUMMARY</p>
              <TrendingUp className="h-3.5 w-3.5 text-copper" />
            </div>

            {/* Total ticket revenue */}
            <div className="mb-4">
              <p className="font-mono text-[9px] uppercase tracking-widest text-foreground/40 mb-1">Total ticket revenue</p>
              <p className="font-display text-4xl text-admitted">
                ₦{(revenue.totalKobo / 100).toLocaleString('en-NG')}
              </p>
            </div>

            {/* Ticket breakdown */}
            <div className="grid grid-cols-2 gap-px bg-foreground/10">
              <div className="bg-background p-3 text-center">
                <p className="font-display text-2xl text-admitted">{revenue.paidCount}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-foreground/50">Paid</p>
              </div>
              <div className="bg-background p-3 text-center">
                <p className="font-sans text-xl font-bold text-copper">{revenue.pendingCount}</p>
                <p className="font-sans text-xs font-medium text-muted-foreground">Pending</p>
              </div>
            </div>

            <div className="mt-4 border-t border-border/40 pt-3 flex items-center justify-between">
              <p className="font-sans text-xs text-muted-foreground">
                Settlement T+1 via Paystack · NGN
              </p>
              <a
                href={`/api/payments/export?event_id=${id}`}
                download
                className="font-sans text-xs font-semibold text-copper hover:text-copper/85 border border-copper/30 hover:border-copper/60 px-3 py-1.5 rounded-full transition-all hover:bg-copper/5 shrink-0"
              >
                Export CSV
              </a>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-6">
      <dt className="font-sans text-xs font-semibold text-muted-foreground sm:w-36 shrink-0 mb-1 sm:mb-0 sm:pt-1">
        {label}
      </dt>
      <dd className="font-sans text-sm text-foreground leading-relaxed">
        {value}
      </dd>
    </div>
  )
}

const COMMON_TIMEZONES = [
  'Africa/Abidjan', 'Africa/Accra', 'Africa/Cairo',
  'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi',
  'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/New_York', 'America/Sao_Paulo', 'America/Toronto',
  'America/Mexico_City', 'America/Bogota', 'America/Buenos_Aires',
  'Asia/Calcutta', 'Asia/Dubai', 'Asia/Hong_Kong',
  'Asia/Jakarta', 'Asia/Karachi', 'Asia/Riyadh',
  'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo',
  'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Istanbul',
  'Europe/London', 'Europe/Madrid', 'Europe/Moscow', 'Europe/Paris',
  'Australia/Sydney', 'Pacific/Auckland',
  'UTC',
]
