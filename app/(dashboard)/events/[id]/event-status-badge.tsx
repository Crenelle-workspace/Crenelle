'use client'

import { useState } from 'react'
import { StatusChangeDialog } from '@/components/status-change-dialog'
import { Lock, ChevronDown } from 'lucide-react'

const statusConfig: Record<string, { label: string; cls: string }> = {
  live:      { label: 'Live',      cls: 'status-live' },
  published: { label: 'Published', cls: 'status-published' },
  draft:     { label: 'Draft',     cls: 'status-draft' },
  ended:     { label: 'Ended',     cls: 'status-ended' },
}

const statusColors: Record<string, string> = {
  live:      'status-admitted',
  published: 'status-pending',
  draft:     'bg-foreground/10 text-foreground/60 px-4 py-1',
  ended:     'status-denied',
}

export function EventStatusBadge({
  eventId,
  eventName,
  initialStatus,
  canEdit,
  variant,
}: {
  eventId: string
  eventName: string
  initialStatus: string
  canEdit: boolean
  variant: 'header' | 'overview'
}) {
  const [statusDialogOpen, setStatusDialogOpen] = useState(false)

  const statusInfo = statusConfig[initialStatus] ?? { label: initialStatus, cls: 'status-draft' }

  if (variant === 'header') {
    if (canEdit) {
      return (
        <>
          <button
            type="button"
            onClick={() => setStatusDialogOpen(true)}
            className={`inline-flex items-center gap-1.5 self-start sm:self-end shrink-0 cursor-pointer hover:opacity-85 transition-opacity border border-border/40 hover:border-copper/50 ${statusInfo.cls}`}
            aria-label={`Change Status. Current status: ${statusInfo.label}`}
            title="Click to change event status"
          >
            {initialStatus === 'live' && (
              <span className="size-1.5 rounded-full bg-current animate-blink shrink-0" aria-hidden="true" />
            )}
            <span>{statusInfo.label}</span>
            <ChevronDown className="size-3.5 opacity-75 shrink-0" aria-hidden="true" />
          </button>

          {statusDialogOpen && (
            <StatusChangeDialog
              open={statusDialogOpen}
              onOpenChange={setStatusDialogOpen}
              eventId={eventId}
              eventName={eventName}
              currentStatus={initialStatus}
            />
          )}
        </>
      )
    }

    return (
      <div
        className={`inline-flex items-center gap-2 self-start sm:self-end shrink-0 cursor-not-allowed select-none ${statusInfo.cls}`}
        title="Status change restricted: Only the primary event organizer can change event status."
      >
        <Lock className="size-3 text-copper shrink-0 opacity-80" aria-hidden="true" />
        {initialStatus === 'live' && (
          <span className="size-1.5 rounded-full bg-current animate-blink shrink-0" aria-hidden="true" />
        )}
        {statusInfo.label}
      </div>
    )
  }

  // overview variant
  if (canEdit) {
    return (
      <>
        <button
          type="button"
          onClick={() => setStatusDialogOpen(true)}
          className={`inline-flex items-center gap-2 px-4 py-1 font-display text-lg uppercase cursor-pointer hover:opacity-85 transition-opacity border border-border/40 hover:border-copper/50 ${statusColors[initialStatus] ?? ''}`}
          aria-label={`Change Status. Current status: ${initialStatus}`}
          title="Click to change event status"
        >
          <span>{initialStatus}</span>
          <ChevronDown className="size-4 opacity-75" aria-hidden="true" />
        </button>

        {statusDialogOpen && (
          <StatusChangeDialog
            open={statusDialogOpen}
            onOpenChange={setStatusDialogOpen}
            eventId={eventId}
            eventName={eventName}
            currentStatus={initialStatus}
          />
        )}
      </>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-2 px-4 py-1 font-display text-lg uppercase cursor-not-allowed select-none ${statusColors[initialStatus] ?? ''}`}
      aria-label={`Status: ${initialStatus}`}
      title="Status change restricted: Only the primary event organizer can change event status."
    >
      <Lock className="size-4 text-copper shrink-0 opacity-80" aria-hidden="true" />
      {initialStatus}
    </span>
  )
}
