'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams } from 'next/navigation'
import { Plus, Pencil, X, Users, Lock, Download, Loader2, Send, Search, CheckCircle2 } from 'lucide-react'
import { addAttendee, updateAttendee, cancelAttendeeInvitation, addMultipleAttendees, updateAttendeeTicketTier, resendAttendeePass } from '@/app/actions/attendees'
import { createClient } from '@/lib/supabase/client'
import { fieldCls, labelCls } from '@/lib/form-styles'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SectionHeader } from '@/components/section-header'
import { ReadOnlyPill } from '@/components/read-only-pill'
import { EmptyState } from '@/components/empty-state'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { SeatAllowanceCard } from '@/components/capacity/seat-allowance-card'
import { BuyCapacityModal } from '@/components/capacity/buy-capacity-modal'
import { FREE_SEAT_ALLOWANCE_ERROR_CODE, type SeatAllowanceExceededDetails } from '@/lib/seat-allowance'
import { toast } from 'sonner'
import type { Invitation, Attendee, TicketTier } from '@/lib/types'

type GuestWithInvitation = Attendee & {
  invitation: (Invitation & { ticket_tier?: TicketTier | null }) | null
}

type GuestFilter = 'all' | 'checked_in' | 'not_arrived' | 'registered' | 'manual'

export default function GuestsPageClient({ canEdit }: { canEdit: boolean }) {
  const { id: eventId } = useParams<{ id: string }>()
  const [guests, setGuests] = useState<GuestWithInvitation[]>([])
  const [tiers, setTiers] = useState<TicketTier[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<GuestFilter>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [editGuest, setEditGuest] = useState<GuestWithInvitation | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<GuestWithInvitation | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isSavingTier, setIsSavingTier] = useState<string | null>(null)
  const [resendingId, setResendingId] = useState<string | null>(null)
  const resendingRef = useRef<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [capacityModal, setCapacityModal] = useState<{
    open: boolean
    blocks: number
    blockSize?: number
    blockPriceKobo?: number
    message: string | null
  }>({ open: false, blocks: 1, message: null })

  function promptCapacityIfExceeded(result: unknown): result is SeatAllowanceExceededDetails {
    if (
      result &&
      typeof result === 'object' &&
      'code' in result &&
      (result as { code?: string }).code === FREE_SEAT_ALLOWANCE_ERROR_CODE
    ) {
      const details = result as SeatAllowanceExceededDetails
      setCapacityModal({
        open: true,
        blocks: details.blocksNeeded,
        blockSize: details.blockSize,
        blockPriceKobo: details.blockPriceKobo,
        message: details.error,
      })
      return true
    }
    return false
  }

  const exportToCSV = () => {
    if (guests.length === 0) {
      toast.error('No guests to export')
      return
    }

    const headers = [
      'Name',
      'Email',
      'Phone',
      'Source',
      'Ticket Tier',
      'Ticket Price',
      'Status',
      'Party Size',
      'Seat Info',
      'Registered At',
      'Checked In At',
      'Checked In By',
    ]

    const escapeCSV = (val: string | number | null | undefined): string => {
      if (val === null || val === undefined) return ''
      const str = String(val)
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`
      }
      return str
    }

    const rows = guests.map((g) => [
      escapeCSV(g.name),
      escapeCSV(g.email),
      escapeCSV(g.phone),
      escapeCSV(g.source === 'public_registration' ? 'Public Registration' : 'Manual / Imported'),
      escapeCSV(g.invitation?.ticket_tier?.name ?? 'No Tier'),
      escapeCSV(
        g.invitation?.ticket_tier?.price
          ? `${g.invitation.ticket_tier.currency ?? 'NGN'} ${Math.ceil(g.invitation.ticket_tier.price / 100).toLocaleString('en-NG')}`
          : 'Free'
      ),
      escapeCSV(g.invitation?.status ?? 'pending'),
      escapeCSV(g.invitation?.party_size ?? 1),
      escapeCSV(g.invitation?.seat_info),
      escapeCSV(g.created_at ? new Date(g.created_at).toISOString() : ''),
      escapeCSV(g.invitation?.checked_in_at ? new Date(g.invitation.checked_in_at).toISOString() : ''),
      escapeCSV(g.invitation?.checked_in_by),
    ])

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `guests-${eventId}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const loadGuests = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('attendees')
      .select('*, invitations(*, ticket_tier:ticket_tiers(*))')
      .eq('event_id', eventId)
      .or('source.in.(imported,manual),registration_status.eq.accepted')
      .order('created_at', { ascending: true })
    const rawList = (data ?? []) as unknown as (Attendee & {
      invitations?: (Invitation & { ticket_tier?: TicketTier | null })[]
    })[]
    setGuests(rawList.map((g) => ({ ...g, invitation: g.invitations?.[0] ?? null })))
  }, [eventId])

  const loadTiers = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('ticket_tiers')
      .select('*')
      .eq('event_id', eventId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true })
    setTiers((data ?? []) as TicketTier[])
  }, [eventId])

  useEffect(() => {
    const supabase = createClient()

    async function init() {
      try {
        await Promise.all([loadGuests(), loadTiers()])
      } finally {
        setLoading(false)
      }
    }
    init()

    const poll = setInterval(() => {
      loadGuests()
      loadTiers()
    }, 60000)

    const channel = supabase
      .channel(`guests-${eventId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendees', filter: `event_id=eq.${eventId}` }, () => loadGuests())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invitations', filter: `event_id=eq.${eventId}` }, () => loadGuests())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_tiers', filter: `event_id=eq.${eventId}` }, () => loadTiers())
      .subscribe()

    return () => {
      clearInterval(poll)
      supabase.removeChannel(channel)
    }
  }, [eventId, loadGuests, loadTiers])

  async function handleAdd(formData: FormData) {
    setIsSaving(true)
    try {
      const result = await addAttendee(eventId, formData)
      if (promptCapacityIfExceeded(result)) {
        return
      }
      if (result?.error) {
        toast.error(result.error)
      } else if (result?.warning) {
        toast.warning(result.warning, { duration: 6000 })
        setAddOpen(false)
        await loadGuests()
      } else {
        toast.success('Guest added and QR pass sent')
        setAddOpen(false)
        await loadGuests()
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'An error occurred')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleBulkAdd(emailsText: string, partySize: number) {
    setIsSaving(true)
    try {
      const result = await addMultipleAttendees(eventId, emailsText, partySize)
      if (promptCapacityIfExceeded(result)) {
        return
      }
      if (result?.error) toast.error(result.error)
      else {
        if (result?.warning) {
          toast.warning(result.warning)
        } else {
          toast.success(`Added ${result?.count} guest(s) and queued QR passes`)
        }
        setAddOpen(false)
        await loadGuests()
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'An error occurred')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleUpdate(formData: FormData) {
    if (!editGuest) return
    setIsSaving(true)
    try {
      const result = await updateAttendee(editGuest.id, eventId, formData)
      if (promptCapacityIfExceeded(result)) {
        return
      }
      if (result?.error) toast.error(result.error)
      else if (result?.warning) {
        toast.warning(result.warning)
        setEditGuest(null)
        await loadGuests()
      } else {
        const sentPass = formData.get('resend_pass') === 'true' || formData.get('resend_pass') === 'on'
        toast.success(sentPass ? 'Guest updated & pass sent' : 'Guest updated')
        setEditGuest(null)
        await loadGuests()
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'An error occurred')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleResendPass(guest: GuestWithInvitation) {
    if (resendingRef.current.has(guest.id) || resendingId) return
    resendingRef.current.add(guest.id)
    setResendingId(guest.id)
    try {
      const result = await resendAttendeePass(guest.id, eventId)
      if (promptCapacityIfExceeded(result)) {
        return
      }
      if (result?.error) {
        toast.error(result.error)
      } else if (result?.warning) {
        toast.warning(result.warning)
      } else {
        toast.success(`Entry pass sent to ${guest.email || guest.phone || guest.name}`)
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to resend pass')
    } finally {
      setResendingId(null)
      setTimeout(() => {
        resendingRef.current.delete(guest.id)
      }, 3000)
    }
  }

  async function handleTierChange(guestId: string, tierId: string | null) {
    setIsSavingTier(guestId)
    try {
      const result = await updateAttendeeTicketTier(guestId, eventId, tierId)
      if (result?.error) {
        toast.error(result.error)
      } else {
        toast.success('Ticket tier updated')
        await loadGuests()
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'An error occurred')
    } finally {
      setIsSavingTier(null)
    }
  }

  const totalSeats = guests.reduce((a, g) => a + (g.invitation?.party_size ?? 1), 0)
  const hasPublicGuests = guests.some((g) => g.source === 'public_registration')
  const checkedInCount = guests.filter((g) => g.invitation?.status === 'checked_in').length

  const filteredGuests = guests.filter((g) => {
    const isCheckedIn = g.invitation?.status === 'checked_in'
    if (filter === 'checked_in' && !isCheckedIn) return false
    if (filter === 'not_arrived' && isCheckedIn) return false
    if (filter === 'registered' && g.source !== 'public_registration') return false
    if (filter === 'manual' && g.source === 'public_registration') return false

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      const matches =
        g.name.toLowerCase().includes(q) ||
        (g.email && g.email.toLowerCase().includes(q)) ||
        (g.phone && g.phone.toLowerCase().includes(q))
      if (!matches) return false
    }
    return true
  })

  const filterOptions: Array<{ id: GuestFilter; label: string }> = [
    { id: 'all', label: `All (${guests.length})` },
    { id: 'checked_in', label: `Checked In (${checkedInCount})` },
    { id: 'not_arrived', label: `Not Arrived (${guests.length - checkedInCount})` },
    ...(hasPublicGuests
      ? [
          { id: 'registered' as const, label: 'Public Signups' },
          { id: 'manual' as const, label: 'Added Manually' },
        ]
      : []),
  ]

  return (
    <div>
      {/* Section header + Add button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 border-b border-border/40 pb-6">
        <SectionHeader
          eyebrow="Confirmed Guests"
          title="Guest List"
          subtitle={
            loading
              ? 'Loading guests...'
              : `${guests.length} confirmed guest${guests.length !== 1 ? 's' : ''} · ${totalSeats} total ${totalSeats === 1 ? 'spot' : 'spots'}`
          }
        />

        <div className="flex items-center gap-3 shrink-0">
          <Button
            onClick={exportToCSV}
            variant="ghost"
            className="gap-2 h-10 px-4 text-xs font-semibold text-foreground/70 hover:text-foreground border border-border/40 rounded-full cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>

          {canEdit ? (
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button variant="copper" className="gap-2 h-10 px-5 text-xs font-bold shrink-0 rounded-full cursor-pointer">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Guest
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-background border border-border/40 max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="font-sans text-2xl font-bold text-foreground">Add Guests</DialogTitle>
                </DialogHeader>
                <Tabs defaultValue="single" className="w-full mt-2">
                  <TabsList variant="line" className="border-b border-border/40 w-full justify-start mb-4">
                    <TabsTrigger value="single" className="font-sans text-xs font-semibold px-4 py-2 border-b-2 border-transparent data-[state=active]:border-copper">
                      Single Guest
                    </TabsTrigger>
                    <TabsTrigger value="bulk" className="font-sans text-xs font-semibold px-4 py-2 border-b-2 border-transparent data-[state=active]:border-copper">
                      Multiple Guests
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="single" className="mt-0">
                    <GuestForm onSubmit={handleAdd} loading={isSaving} prefix="add" tiers={tiers} />
                  </TabsContent>
                  <TabsContent value="bulk" className="mt-0">
                    <BulkGuestForm onSubmit={handleBulkAdd} loading={isSaving} />
                  </TabsContent>
                </Tabs>
              </DialogContent>
            </Dialog>
          ) : (
            <div className="flex items-center gap-2">
              <ReadOnlyPill mode="view-only" label="View Only" />
              <Button
                disabled
                variant="outline"
                className="opacity-60 cursor-not-allowed gap-2 text-xs font-bold rounded-full"
                title="Only the event owner or co-organisers can add guests"
              >
                <Lock className="h-3.5 w-3.5 text-copper" />
                Add Guest (Restricted)
              </Button>
            </div>
          )}
        </div>
      </div>

      {canEdit && (
        <SeatAllowanceCard eventId={eventId} variant="banner" refreshSignal={totalSeats} />
      )}

      {/* Search & Filters */}
      {!loading && guests.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
          <div className="flex gap-1 border border-border/40 rounded-xl p-1 bg-card/40 overflow-x-auto max-w-full no-scrollbar shrink-0">
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`font-sans text-xs px-3 py-1.5 rounded-lg transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                  filter === opt.id
                    ? 'bg-foreground text-background font-bold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or phone..."
              aria-label="Search guests"
              className="w-full bg-background border border-border/40 text-foreground font-sans text-xs px-4 py-2 pl-9 pr-8 placeholder:text-muted-foreground focus:outline-none focus:border-copper rounded-xl transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear guest search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Guest list */}
      {loading ? (
        <div className="border border-border/40 rounded-2xl overflow-hidden animate-pulse">
          <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_auto_auto_auto_auto] bg-card border-b border-border/40 px-4 py-3 gap-4">
            {['Name', 'Contact', 'Status', 'Party', 'Seat', ''].map((h) => (
              <span key={h} className="font-sans text-xs font-semibold text-muted-foreground">{h}</span>
            ))}
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-4 border-b border-border/10">
              <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_auto_auto_auto_auto] items-center gap-4">
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-4 w-12" />
                <div className="h-8" />
              </div>
              <div className="sm:hidden flex flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
          ))}
        </div>
      ) : guests.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title="No Confirmed Guests Yet"
          subtitle={
            canEdit
              ? 'Add guests manually or approve public registrations — everyone with an active QR pass appears here.'
              : 'No confirmed guests yet for this event.'
          }
          action={
            canEdit ? (
              <Button
                variant="copper"
                onClick={() => setAddOpen(true)}
                className="gap-2 h-10 px-5 text-xs font-bold rounded-full cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Your First Guest
              </Button>
            ) : null
          }
        />
      ) : filteredGuests.length === 0 ? (
        <div className="py-12 border border-dashed border-border/40 rounded-2xl text-center space-y-2">
          <p className="font-sans text-sm font-semibold text-foreground">No matching guests</p>
          <p className="font-sans text-xs text-muted-foreground">Try clearing your search or switching filter.</p>
        </div>
      ) : (
        <div className="border border-border/40 rounded-2xl overflow-hidden">
          {/* Table header (Desktop) */}
          <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_110px_84px_90px_104px] bg-card border-b border-border/40 px-4 py-3 gap-4">
            {['Name', 'Contact', 'Status', 'Party', 'Seat', ''].map((h) => (
              <span key={h} className="font-sans text-xs font-semibold text-muted-foreground">{h}</span>
            ))}
          </div>

          {/* Rows */}
          {filteredGuests.map((guest) => {
            const isCheckedIn = guest.invitation?.status === 'checked_in'
            const partySize = guest.invitation?.party_size ?? 1
            const isPublicSignup = guest.source === 'public_registration'

            return (
              <div
                key={guest.id}
                className="border-b border-border/10 hover:bg-stone-500/5 transition-colors group"
              >
                {/* Desktop Row (sm:grid) */}
                <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_110px_84px_90px_104px] items-center px-4 py-4 gap-4">
                  <div className="flex flex-col truncate min-w-0 pr-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-sans text-sm text-foreground font-semibold truncate">{guest.name}</span>
                      {isPublicSignup && (
                        <span className="font-sans text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-500/10 text-muted-foreground border border-border/40 shrink-0">
                          Registered
                        </span>
                      )}
                    </div>
                    {canEdit ? (
                      <select
                        value={guest.invitation?.ticket_tier_id ?? ''}
                        disabled={isSavingTier === guest.id}
                        onChange={(e) => handleTierChange(guest.id, e.target.value || null)}
                        aria-label={`Ticket tier for ${guest.name}`}
                        className="self-start font-sans text-[10px] bg-copper/10 text-copper px-2 py-0.5 mt-1 font-semibold border border-copper/20 rounded-md outline-none cursor-pointer hover:bg-copper/20 max-w-full truncate"
                      >
                        <option value="">No Tier</option>
                        {tiers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      guest.invitation?.ticket_tier?.name && (
                        <span className="inline-block self-start font-sans text-[10px] bg-copper/10 text-copper px-2 py-0.5 mt-1 rounded-full font-semibold truncate max-w-full">
                          {guest.invitation.ticket_tier.name}
                        </span>
                      )
                    )}
                  </div>

                  <div className="flex flex-col truncate">
                    <span className="font-sans text-xs text-muted-foreground truncate">{guest.email || '—'}</span>
                    {guest.phone && <span className="font-sans text-[10px] text-muted-foreground/70 truncate">{guest.phone}</span>}
                  </div>

                  <div>
                    {isCheckedIn ? (
                      <span className="inline-flex items-center gap-1 font-sans text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        Checked In
                      </span>
                    ) : (
                      <span className="inline-flex items-center font-sans text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-500/10 text-muted-foreground border border-border/40">
                        Pass Issued
                      </span>
                    )}
                  </div>

                  <div className="flex items-center shrink-0">
                    <span className="font-sans text-xs font-semibold text-copper" title="Number of people admitted on this pass">
                      {partySize} {partySize === 1 ? 'guest' : 'guests'}
                    </span>
                  </div>

                  <span className="font-sans text-xs text-muted-foreground truncate">
                    {guest.invitation?.seat_info || '—'}
                  </span>

                  <div className="flex gap-1 justify-end">
                    {canEdit && (
                      <>
                        {(guest.email || guest.phone) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={resendingId === guest.id}
                            className="h-8 w-8 text-copper/80 hover:text-copper hover:bg-copper/10 opacity-75 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0 cursor-pointer"
                            onClick={() => handleResendPass(guest)}
                            aria-label={`Resend pass to ${guest.name}`}
                            title={`Resend QR entry pass to ${guest.email || guest.phone}`}
                          >
                            {resendingId === guest.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-copper" aria-hidden="true" />
                            ) : (
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-foreground/5 opacity-75 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0 cursor-pointer"
                          onClick={() => setEditGuest(guest)}
                          aria-label={`Edit guest ${guest.name}`}
                          title="Edit guest details"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600/70 dark:text-red-400/70 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 opacity-75 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0 cursor-pointer"
                          onClick={() => setDeleteTarget(guest)}
                          aria-label={`Remove guest ${guest.name}`}
                          title="Cancel guest invitation"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Mobile Card View (sm:hidden) */}
                <div className="sm:hidden flex flex-col p-4 gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col min-w-0 pr-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-sans text-sm font-bold text-foreground truncate">{guest.name}</span>
                        {isPublicSignup && (
                          <span className="font-sans text-[9px] font-semibold px-2 py-0.5 rounded-full bg-stone-500/10 text-muted-foreground border border-border/40 shrink-0">
                            Registered
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {isCheckedIn ? (
                          <span className="inline-flex items-center gap-1 font-sans text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            Checked In
                          </span>
                        ) : (
                          <span className="inline-flex items-center font-sans text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-500/10 text-muted-foreground border border-border/40">
                            Pass Issued
                          </span>
                        )}
                        {canEdit ? (
                          <select
                            value={guest.invitation?.ticket_tier_id ?? ''}
                            disabled={isSavingTier === guest.id}
                            onChange={(e) => handleTierChange(guest.id, e.target.value || null)}
                            aria-label={`Ticket tier for ${guest.name}`}
                            className="font-sans text-[10px] bg-copper/10 text-copper px-2 py-0.5 font-semibold border border-copper/20 rounded-full outline-none cursor-pointer max-w-full truncate"
                          >
                            <option value="">No Tier</option>
                            {tiers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          guest.invitation?.ticket_tier?.name && (
                            <span className="inline-block font-sans text-[10px] bg-copper/10 text-copper px-2 py-0.5 rounded-full font-semibold truncate max-w-full">
                              {guest.invitation.ticket_tier.name}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-sans text-xs font-bold text-copper" title="Party size">
                        {partySize} {partySize === 1 ? 'guest' : 'guests'}
                      </span>
                      {canEdit && (
                        <div className="flex gap-1">
                          {(guest.email || guest.phone) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={resendingId === guest.id}
                              className="h-7 w-7 text-copper hover:bg-copper/10"
                              onClick={() => handleResendPass(guest)}
                              aria-label={`Resend pass to ${guest.name}`}
                              title="Resend QR entry pass"
                            >
                              {resendingId === guest.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-copper" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            onClick={() => setEditGuest(guest)}
                            aria-label={`Edit guest ${guest.name}`}
                            title="Edit guest"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-600/80 dark:text-red-400/80 hover:text-red-600 dark:hover:text-red-400"
                            onClick={() => setDeleteTarget(guest)}
                            aria-label={`Remove guest ${guest.name}`}
                            title="Cancel invitation"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs font-sans text-muted-foreground pt-1 border-t border-border/20">
                    <span className="truncate pr-2">{guest.email || guest.phone || '—'}</span>
                    {guest.invitation?.seat_info && (
                      <span className="text-[11px] text-muted-foreground shrink-0 bg-stone-500/10 px-2 py-0.5 rounded-full">
                        {guest.invitation.seat_info}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Edit dialog */}
      {canEdit && (
        <>
          <Dialog open={!!editGuest} onOpenChange={(o) => !o && setEditGuest(null)}>
            <DialogContent className="bg-background border border-border/40 max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-sans text-2xl font-bold text-foreground">Edit Guest</DialogTitle>
              </DialogHeader>
              {editGuest && (
                <GuestForm
                  onSubmit={handleUpdate}
                  loading={isSaving}
                  prefix="edit"
                  tiers={tiers}
                  defaultValues={{
                    name: editGuest.name,
                    phone: editGuest.phone ?? '',
                    email: editGuest.email ?? '',
                    party_size: editGuest.invitation?.party_size ?? 1,
                    seat_info: editGuest.invitation?.seat_info ?? '',
                    ticket_tier_id: editGuest.invitation?.ticket_tier_id ?? '',
                  }}
                />
              )}
            </DialogContent>
          </Dialog>

          <ConfirmDialog
            open={!!deleteTarget}
            onOpenChange={(open) => !open && setDeleteTarget(null)}
            title="Cancel Invitation"
            description="This action cannot be undone."
            subject={deleteTarget?.name}
            subjectLabel="Guest Name"
            body="Cancelling this guest's invitation will invalidate their QR code entry pass. This cannot be undone."
            confirmLabel="Cancel Invitation"
            isPending={isDeleting}
            onConfirm={async () => {
              if (!deleteTarget) return
              setIsDeleting(true)
              try {
                const result = await cancelAttendeeInvitation(deleteTarget.id, eventId)
                if (result?.error) toast.error(result.error)
                else {
                  toast.success('Invitation cancelled')
                  await loadGuests()
                  setDeleteTarget(null)
                }
              } catch (e: unknown) {
                toast.error(e instanceof Error ? e.message : 'An error occurred')
              } finally {
                setIsDeleting(false)
              }
            }}
          />
          <BuyCapacityModal
            open={capacityModal.open}
            onOpenChange={(open) => setCapacityModal((prev) => ({ ...prev, open }))}
            eventId={eventId}
            initialBlocks={capacityModal.blocks}
            blockSize={capacityModal.blockSize}
            blockPriceKobo={capacityModal.blockPriceKobo}
            reasonMessage={capacityModal.message}
          />
        </>
      )}
    </div>
  )
}

function GuestForm({
  onSubmit,
  loading,
  defaultValues,
  prefix,
  tiers,
}: {
  onSubmit: (f: FormData) => void
  loading: boolean
  prefix: string
  defaultValues?: {
    name: string
    phone: string
    email: string
    party_size: number
    seat_info: string
    ticket_tier_id?: string | null
  }
  tiers: TicketTier[]
}) {
  return (
    <form action={onSubmit} className="flex flex-col gap-5 mt-2">
      {prefix === 'add' && (
        <p className="rounded-xl border border-copper/25 bg-copper/5 px-3.5 py-2.5 font-sans text-xs text-muted-foreground leading-relaxed">
          Saving automatically generates a QR pass and emails it to guests with an email address.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={`${prefix}-g-name`} className={labelCls}>Full Name *</label>
        <input id={`${prefix}-g-name`} name="name" defaultValue={defaultValues?.name} placeholder="e.g. Ngozi Okafor" required className={fieldCls} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${prefix}-g-phone`} className={labelCls}>Phone</label>
          <input id={`${prefix}-g-phone`} name="phone" type="tel" defaultValue={defaultValues?.phone} placeholder="+234..." className={fieldCls} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${prefix}-g-email`} className={labelCls}>Email</label>
          <input id={`${prefix}-g-email`} name="email" type="email" defaultValue={defaultValues?.email} placeholder="Optional" className={fieldCls} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${prefix}-g-party`} className={labelCls}>Admits (party size) *</label>
          <input id={`${prefix}-g-party`} name="party_size" type="number" min="1" max="20" defaultValue={defaultValues?.party_size ?? 1} required className={fieldCls} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${prefix}-g-seat`} className={labelCls}>Seat / Table</label>
          <input id={`${prefix}-g-seat`} name="seat_info" defaultValue={defaultValues?.seat_info} placeholder="e.g. Table 5" className={fieldCls} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${prefix}-g-tier`} className={labelCls}>Ticket Tier</label>
        <select
          id={`${prefix}-g-tier`}
          name="ticket_tier_id"
          defaultValue={defaultValues?.ticket_tier_id ?? ''}
          className={`${fieldCls} appearance-none cursor-pointer pr-8 bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23666%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-size-[0.65rem_auto] bg-position-[right_1rem_center] bg-no-repeat`}
        >
          <option value="">No Tier / Standard</option>
          {tiers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.price === 0 ? 'Free' : `${Math.ceil(t.price / 100).toLocaleString('en-NG')} ${t.currency || 'NGN'}`})
            </option>
          ))}
        </select>
      </div>

      {prefix === 'edit' && (
        <label className="flex items-center gap-2.5 cursor-pointer pt-1">
          <input
            type="checkbox"
            name="resend_pass"
            value="true"
            defaultChecked
            className="h-4 w-4 rounded border-border text-copper focus:ring-copper cursor-pointer"
          />
          <span className="font-sans text-xs text-muted-foreground">
            Send updated QR entry pass to guest on save
          </span>
        </label>
      )}

      <Button
        type="submit"
        variant="copper"
        className="w-full h-11 text-xs font-bold mt-2 rounded-full gap-2 cursor-pointer"
        disabled={loading}
        aria-busy={loading}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Saving...
          </>
        ) : (
          'Save Guest'
        )}
      </Button>
    </form>
  )
}

function BulkGuestForm({
  onSubmit,
  loading,
}: {
  onSubmit: (emailsText: string, partySize: number) => void
  loading: boolean
}) {
  const [emailsText, setEmailsText] = useState('')
  const [partySize, setPartySize] = useState(1)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!emailsText.trim()) {
      toast.error('Please enter at least one email address.')
      return
    }
    onSubmit(emailsText, partySize)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 mt-2">
      <p className="rounded-xl border border-copper/25 bg-copper/5 px-3.5 py-2.5 font-sans text-xs text-muted-foreground leading-relaxed">
        Saving automatically generates a QR pass and emails it to every guest listed below.
      </p>

      <div className="flex flex-col gap-2">
        <label htmlFor="bulk-emails" className={labelCls}>Guest Emails *</label>
        <textarea
          id="bulk-emails"
          value={emailsText}
          onChange={(e) => setEmailsText(e.target.value)}
          placeholder={'ada@example.com\nchidi@example.com, ngozi@example.com'}
          required
          rows={6}
          className={`${fieldCls} py-3 resize-none font-sans text-xs h-36`}
        />
        <p className="font-sans text-[11px] text-muted-foreground leading-relaxed">
          Separate multiple email addresses using new lines, commas, or semicolons.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="bulk-party" className={labelCls}>Admits per Guest (party size) *</label>
        <input
          id="bulk-party"
          type="number"
          min="1"
          max="20"
          value={partySize}
          onChange={(e) => setPartySize(Number(e.target.value))}
          required
          className={fieldCls}
        />
        <p className="font-sans text-[11px] text-muted-foreground">
          This party size will be assigned to each guest in the list.
        </p>
      </div>

      <Button
        type="submit"
        variant="copper"
        className="w-full h-11 text-xs font-bold mt-2 rounded-full gap-2 cursor-pointer"
        disabled={loading}
        aria-busy={loading}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Adding guests...
          </>
        ) : (
          'Add Guests & Send Passes'
        )}
      </Button>
    </form>
  )
}
