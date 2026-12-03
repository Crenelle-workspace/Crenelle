'use client'

import { useState, useEffect, useRef, useTransition } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  Pencil,
  Trash2,
  Save,
  X,
  Copy,
  Check,
  Lock,
  Globe,
  Mail,
  Send,
  Image as ImageIcon,
  TrendingUp,
  Loader2,
  CheckCircle2,
  Circle,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  ArrowRight,
} from 'lucide-react'
import { updateEvent, deleteEvent, updateEventStatus } from '@/app/actions/events'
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
  const [updatingStatus, setUpdatingStatus] = useState(false)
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

  // Counts for checklist & stats
  const [regCounts, setRegCounts] = useState({ pending: 0, accepted: 0, rejected: 0 })
  const [confirmedGuestCount, setConfirmedGuestCount] = useState(0)
  const [activeScannerCount, setActiveScannerCount] = useState(0)
  const [tierCount, setTierCount] = useState(0)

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

    async function loadCounts() {
      const [
        { data: regData },
        { count: invCount },
        { count: scCount },
        { count: tCount },
      ] = await Promise.all([
        supabase
          .from('attendees')
          .select('registration_status')
          .eq('event_id', id)
          .eq('source', 'public_registration'),
        supabase
          .from('invitations')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', id)
          .neq('status', 'cancelled'),
        supabase
          .from('scanner_links')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', id)
          .eq('is_active', true),
        supabase
          .from('ticket_tiers')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', id)
          .is('deleted_at', null),
      ])

      if (regData) {
        setRegCounts({
          pending: regData.filter((r) => r.registration_status === 'pending').length,
          accepted: regData.filter((r) => r.registration_status === 'accepted').length,
          rejected: regData.filter((r) => r.registration_status === 'rejected').length,
        })
      }
      setConfirmedGuestCount(invCount ?? 0)
      setActiveScannerCount(scCount ?? 0)
      setTierCount(tCount ?? 0)
    }

    loadEvent()
    loadProfiles()
    loadCounts()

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

    const poll = setInterval(() => {
      loadEvent()
      loadCounts()
    }, 60000)

    const channel = supabase
      .channel(`event-detail-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'events', filter: `id=eq.${id}` }, () => loadEvent())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendees', filter: `event_id=eq.${id}` }, () => loadCounts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invitations', filter: `event_id=eq.${id}` }, () => loadCounts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scanner_links', filter: `event_id=eq.${id}` }, () => loadCounts())
      .subscribe()

    return () => {
      clearInterval(poll)
      supabase.removeChannel(channel)
    }
  }, [id])

  if (!event) {
    return (
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-pulse">
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <div className="brutalist-card">
            <div className="flex items-center justify-between mb-8 pb-6 border-b border-border/40">
              <Skeleton className="h-4 w-28" />
              <div className="flex gap-2">
                <Skeleton className="h-9 w-20" />
                <Skeleton className="h-9 w-16" />
                <Skeleton className="h-9 w-20" />
              </div>
            </div>
            <div className="flex flex-col gap-6">
              {['Event Name', 'Event Type', 'Date', 'Time', 'Venue', 'Capacity', 'Status'].map((label) => (
                <div key={label} className="flex flex-col sm:flex-row sm:gap-6">
                  <div className="font-sans text-xs font-semibold text-muted-foreground sm:w-36 shrink-0 mb-1 sm:mb-0">
                    {label}
                  </div>
                  <div className="flex-1">
                    <Skeleton className="w-48 h-5" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          <div className="brutalist-card p-0 overflow-hidden">
            <div className="border-b border-border/40 p-4 bg-foreground/5">
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="aspect-video w-full bg-foreground/5 p-6 flex items-center justify-center">
              <Skeleton className="w-full h-full" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  async function handleQuickStatus(nextStatus: 'published' | 'live') {
    if (!event || updatingStatus) return
    setUpdatingStatus(true)
    try {
      const result = await updateEventStatus(id, nextStatus)
      if (result?.error) {
        if (result.error.includes('Settings → Payments')) {
          toast.error(result.error, {
            action: {
              label: 'Go to Payments',
              onClick: () => router.push('/settings/payments'),
            },
          })
        } else {
          toast.error(result.error)
        }
      } else {
        setEvent({ ...event, status: nextStatus })
        toast.success(nextStatus === 'published' ? 'Event published! Registration is now open.' : 'Doors are open — ushers can scan passes now.')
        router.refresh()
      }
    } finally {
      setUpdatingStatus(false)
    }
  }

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

      const supabase = createClient()
      const { data: updatedEvent } = await supabase.from('events').select('*').eq('id', id).single()
      if (updatedEvent) setEvent(updatedEvent)
      router.refresh()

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

        <form action={handleUpdate} className="bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col gap-6">
          {error && (
            <div role="alert" aria-live="assertive" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 rounded-r-xl font-sans text-xs text-red-600 dark:text-red-400 font-medium leading-relaxed">
              {error}
            </div>
          )}

          {/* Event Type */}
          <div className="flex flex-col gap-2">
            <span className={labelCls}>Event Access Type</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setEditEventType('closed')}
                className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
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
                className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="ev-date" className={labelCls}>Date *</label>
              <input
                id="ev-date"
                name="date"
                type="date"
                defaultValue={event.date}
                required
                className={fieldCls}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="ev-time" className={labelCls}>Time</label>
              <input id="ev-time" name="time" type="time" defaultValue={event.time ?? ''} className={fieldCls} />
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                  Timezone: {editTimezone}
                </span>
                <button
                  type="button"
                  onClick={() => setShowTzPicker((v) => !v)}
                  className="font-mono text-[9px] uppercase tracking-widest text-copper hover:underline underline-offset-2 transition-colors cursor-pointer"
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
            <label htmlFor="ev-capacity" className={labelCls}>Venue Capacity (optional)</label>
            <input id="ev-capacity" name="capacity" type="number" min="1" defaultValue={event.capacity ?? ''} placeholder="e.g. 300" className={fieldCls} />
            <p className="font-sans text-[11px] text-muted-foreground">Total headcount your venue can hold</p>
          </div>

          {editEventType === 'open' && (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="ev-max-reg" className={labelCls}>Public Signup Limit (optional)</label>
                <input
                  id="ev-max-reg"
                  name="max_registrations"
                  type="number"
                  min="1"
                  defaultValue={event.max_registrations ?? ''}
                  placeholder="Leave empty for unlimited"
                  className={fieldCls}
                />
                <p className="font-sans text-[11px] text-muted-foreground">Once reached, new signups join the waitlist automatically</p>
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
                    Automatically confirm new signups and email them a QR pass without manual review.
                  </p>
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-status" className={labelCls}>Event Status</label>
            <select
              id="ev-status"
              name="status"
              defaultValue={event.status}
              className={`${fieldCls} appearance-none cursor-pointer`}
            >
              <option value="draft">Draft — hidden from guests, scanning closed</option>
              <option value="published">Published — registration open, scanning closed</option>
              <option value="live">Live — doors open for usher QR scanning</option>
              <option value="ended">Ended — event over, registration and scanning closed</option>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-location-url" className={labelCls}>Google Maps Link (optional)</label>
            <input
              id="ev-location-url"
              name="location_url"
              defaultValue={event.location_url ?? ''}
              placeholder="https://maps.google.com/..."
              className={fieldCls}
            />
          </div>

          <EventBannerInput defaultValue={event.banner_url} />

          {/* Email Sender Identity */}
          <div className="flex flex-col gap-2">
            <label htmlFor="ev-sender-profile" className={labelCls}>Email Sender</label>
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
              The sender name guests see when receiving passes and reminders for this event.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ev-desc" className={labelCls}>Event Description</label>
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

          <div className="flex gap-3 pt-2 border-t border-border/40">
            <Button type="submit" variant="copper" disabled={loading} className="gap-2 h-11 px-6 text-xs font-bold rounded-full cursor-pointer">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {loading ? 'Saving...' : 'Save Changes'}
            </Button>
            <Button type="button" variant="outline" onClick={() => setEditing(false)} className="gap-2 h-11 px-6 text-xs font-bold rounded-full cursor-pointer">
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
          </div>
        </form>
      </div>
    )
  }

  const isOpenEvent = event.event_type === 'open'
  const checklistSteps = [
    {
      label: 'Event details & venue added',
      done: Boolean(event.name && event.date && event.venue),
      href: null as string | null,
    },
    isOpenEvent
      ? {
          label: tierCount > 0 ? `${tierCount} ticket tier${tierCount === 1 ? '' : 's'} configured` : 'Set up ticket tiers (or keep free RSVP)',
          done: tierCount > 0 || confirmedGuestCount > 0,
          href: `/events/${id}/tickets`,
        }
      : {
          label: confirmedGuestCount > 0 ? `${confirmedGuestCount} guest${confirmedGuestCount === 1 ? '' : 's'} invited` : 'Add guests to your list',
          done: confirmedGuestCount > 0,
          href: `/events/${id}/guests`,
        },
    {
      label: event.status === 'draft' ? 'Publish event so guests can register' : 'Event is published',
      done: event.status === 'published' || event.status === 'live' || event.status === 'ended',
      href: null as string | null,
    },
    {
      label: activeScannerCount > 0 ? `${activeScannerCount} door scanner link${activeScannerCount === 1 ? '' : 's'} ready` : 'Create a door scanner link for ushers',
      done: activeScannerCount > 0,
      href: `/events/${id}/scanner-links`,
    },
  ]

  const pageContentCounts = [
    { label: 'Agenda Sessions', count: event.agenda?.length ?? 0 },
    { label: 'Speakers', count: event.speakers?.length ?? 0 },
    { label: 'FAQs', count: event.faqs?.length ?? 0 },
    ...(isOpenEvent ? [{ label: 'Signup Questions', count: event.registration_questions?.length ?? 0 }] : []),
  ]

  return (
    <div className="max-w-6xl w-full mx-auto space-y-6">
      {/* ── Launch Checklist Banner (Draft / Published) ── */}
      {(event.status === 'draft' || event.status === 'published') && (
        <div className="rounded-3xl border border-copper/30 bg-card/60 backdrop-blur-xl p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/40">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{event.status === 'draft' ? 'Ready to launch?' : 'Event published'}</span>
              </div>
              <h2 className="font-sans text-base sm:text-lg font-bold text-foreground">
                {event.status === 'draft'
                  ? 'Finish these quick steps and publish your event'
                  : 'Registration is open — open doors when guests arrive'}
              </h2>
            </div>

            {canEdit && (
              <Button
                type="button"
                variant="copper"
                disabled={updatingStatus}
                onClick={() => handleQuickStatus(event.status === 'draft' ? 'published' : 'live')}
                className="rounded-full h-10 px-5 text-xs font-bold gap-2 shrink-0 cursor-pointer"
              >
                {updatingStatus ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Updating...
                  </>
                ) : event.status === 'draft' ? (
                  <>
                    Publish Event
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Open Doors (Go Live)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
            {checklistSteps.map((step) => {
              const content = (
                <div
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs transition-colors h-full ${
                    step.done
                      ? 'border-emerald-500/25 bg-emerald-500/5 text-foreground'
                      : 'border-border/50 bg-background/50 hover:border-copper/40 text-foreground'
                  }`}
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-4 w-4 text-copper shrink-0 mt-0.5" />
                  )}
                  <span className="font-sans font-medium leading-snug">{step.label}</span>
                </div>
              )
              return step.href ? (
                <Link key={step.label} href={step.href} className="block">
                  {content}
                </Link>
              ) : (
                <div key={step.label}>{content}</div>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <div className="brutalist-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-8 pb-6 border-b border-border/40">
              <div className="flex items-center gap-3">
                <p className="font-sans text-xs font-semibold text-muted-foreground uppercase tracking-wider">Event Details</p>
                {!canEdit && role && (
                  <ReadOnlyPill mode="read-only" label="View Only" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canRemind ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setReminderOpen(true)}
                    className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground border border-border/40 rounded-full h-9 px-3 sm:px-4 cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    Send Reminder
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled
                    title="Broadcast reminders restricted: Requires Co-Organiser or Owner permissions"
                    className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground/60 border border-border/40 rounded-full h-9 px-3 sm:px-4 cursor-not-allowed opacity-60"
                  >
                    <Lock className="h-3 w-3 text-copper" aria-hidden="true" />
                    Send Reminder
                  </Button>
                )}
                {canEdit ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleStartEditing}
                    className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground border border-border/40 rounded-full h-9 px-3 sm:px-4 cursor-pointer"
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
                    className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-muted-foreground/60 border border-border/40 rounded-full h-9 px-3 sm:px-4 cursor-not-allowed opacity-60"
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
                    className="gap-1.5 sm:gap-2 font-sans text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 border border-red-500/20 rounded-full h-9 px-3 sm:px-4 cursor-pointer"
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
              {event.capacity && <Row label="Venue Capacity" value={`${event.capacity} people`} />}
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
            <div className="brutalist-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border/40">
                <p className="font-sans text-xs font-semibold text-copper uppercase tracking-wider">Public Registration Link</p>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/register/${event.registration_slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-foreground hover:text-copper border border-border/40 rounded-full h-8 px-3 transition-colors"
                  >
                    <span>Open Page</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={copyRegistrationLink}
                    className="gap-2 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground border border-border/40 rounded-full h-8 px-3 cursor-pointer"
                  >
                    {copiedRegLink ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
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
              </div>

              {event.status === 'draft' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    This event is still a <strong>Draft</strong>. Guests cannot open the link until you publish the event above.
                  </span>
                </div>
              )}

              <p className="font-mono text-xs text-muted-foreground break-all">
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
                <p className="font-sans text-xs text-muted-foreground">
                  Signup limit: {event.max_registrations} registrations
                </p>
              )}
            </div>
          )}

          {/* Event Page Content Summary (Agenda / Speakers / FAQs / Questions) */}
          <div className="brutalist-card">
            <div className="flex items-center justify-between gap-3 mb-4 pb-4 border-b border-border/40">
              <div>
                <p className="font-sans text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Event Page Extras
                </p>
                <p className="font-sans text-xs text-muted-foreground mt-0.5">
                  Add a schedule, speakers, FAQs, or custom signup questions to your event page.
                </p>
              </div>
              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleStartEditing}
                  className="rounded-full text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Customize Page
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {pageContentCounts.map((item) => (
                <div key={item.label} className="rounded-xl border border-border/40 bg-background/60 p-3 text-center">
                  <p className="font-sans text-lg font-bold text-foreground">{item.count}</p>
                  <p className="font-sans text-[11px] text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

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
                  <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                    Send a reminder email with event details and their QR entry pass to{' '}
                    <span className="font-semibold text-foreground">
                      {confirmedGuestCount} confirmed {confirmedGuestCount === 1 ? 'guest' : 'guests'}
                    </span>
                    .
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
                    variant="copper"
                    className="flex-1 h-12 text-xs font-bold gap-2 rounded-full cursor-pointer"
                    disabled={sendingReminder || confirmedGuestCount === 0}
                    onClick={handleSendReminder}
                  >
                    {sendingReminder ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        {updateNoticeInfo
                          ? 'Send Update Emails'
                          : `Send to ${confirmedGuestCount} ${confirmedGuestCount === 1 ? 'Guest' : 'Guests'}`}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Right Column (Banner frame) */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-8 space-y-6 print:hidden">
          <div className="brutalist-card p-0 overflow-hidden group">
            <div className="border-b border-border/40 p-4 bg-foreground/5">
              <p className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Event Banner</p>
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
            ) : canEdit ? (
              <button
                type="button"
                onClick={handleStartEditing}
                className="w-[calc(100%-3rem)] flex flex-col items-center justify-center border-dashed border-2 border-foreground/15 hover:border-copper/50 m-6 p-6 text-center bg-void/5 transition-colors cursor-pointer"
              >
                <ImageIcon className="h-8 w-8 text-muted-foreground/60 mb-2" />
                <p className="font-sans text-xs font-bold text-foreground">
                  Add an event banner
                </p>
                <p className="font-sans text-[11px] text-muted-foreground mt-1 max-w-55 leading-relaxed">
                  Click here to upload a banner image for emails and your registration page.
                </p>
              </button>
            ) : (
              <div className="flex flex-col items-center justify-center border-dashed border-2 border-foreground/15 m-6 p-6 text-center select-none bg-void/5">
                <ImageIcon className="h-8 w-8 text-foreground/30 mb-2" />
                <p className="font-sans text-xs font-semibold text-muted-foreground">
                  No banner uploaded
                </p>
              </div>
            )}
          </div>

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

          {(role === 'scanner_manager' || role === 'viewer') ? (
            <div className="brutalist-card">
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-border/40">
                <p className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ticket Revenue</p>
                <Lock className="h-3.5 w-3.5 text-copper" />
              </div>
              <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                Financial and revenue metrics are restricted to Organizers and Co-Organizers.
              </p>
            </div>
          ) : revenue && revenue.paidCount > 0 ? (
            <div className="brutalist-card">
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-border/40">
                <p className="font-sans text-xs font-semibold uppercase tracking-wider text-copper">Ticket Revenue</p>
                <TrendingUp className="h-3.5 w-3.5 text-copper" />
              </div>

              <div className="mb-4">
                <p className="font-sans text-xs text-muted-foreground mb-1">Total ticket sales</p>
                <p className="font-display text-4xl text-emerald-600 dark:text-emerald-400">
                  ₦{(revenue.totalKobo / 100).toLocaleString('en-NG')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-px bg-foreground/10">
                <div className="bg-background p-3 text-center">
                  <p className="font-display text-2xl text-emerald-600 dark:text-emerald-400">{revenue.paidCount}</p>
                  <p className="font-sans text-xs font-medium text-muted-foreground">Paid</p>
                </div>
                <div className="bg-background p-3 text-center">
                  <p className="font-sans text-xl font-bold text-copper">{revenue.pendingCount}</p>
                  <p className="font-sans text-xs font-medium text-muted-foreground">Pending</p>
                </div>
              </div>

              <div className="mt-4 border-t border-border/40 pt-3 flex items-center justify-between">
                <p className="font-sans text-xs text-muted-foreground">
                  Payouts settle next business day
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
