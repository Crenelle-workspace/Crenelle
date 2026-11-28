'use client'

import { useEffect, useState } from 'react'
import { Plus, Users, Infinity as InfinityIcon, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatKoboAsNGN } from '@/lib/paystack'
import { BuyCapacityModal } from './buy-capacity-modal'
import type { EventSeatUsage } from '@/lib/seat-allowance'

interface CapacityPurchaseItem {
  id: string
  paystack_reference: string
  blocks_purchased: number
  seats_added: number
  amount_kobo: number
  status: string
  paid_at: string | null
  created_at: string
}

interface SeatAllowanceCardProps {
  eventId: string
  variant?: 'card' | 'banner'
  refreshSignal?: number
}

export function SeatAllowanceCard({
  eventId,
  variant = 'card',
  refreshSignal = 0,
}: SeatAllowanceCardProps) {
  const [seatUsage, setSeatUsage] = useState<EventSeatUsage | null>(null)
  const [purchases, setPurchases] = useState<CapacityPurchaseItem[]>([])
  const [canPurchase, setCanPurchase] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function fetchCapacity() {
      try {
        const res = await fetch(`/api/events/${eventId}/capacity`, { cache: 'no-store' })
        if (!res.ok || cancelled) return
        const json = await res.json()
        if (cancelled) return
        if (json.seatUsage) setSeatUsage(json.seatUsage)
        if (Array.isArray(json.purchases)) setPurchases(json.purchases)
        setCanPurchase(Boolean(json.canPurchase))
      } catch {
        // Non-fatal UI telemetry
      }
    }

    fetchCapacity()
    return () => {
      cancelled = true
    }
  }, [eventId, refreshSignal])

  if (!seatUsage) return null

  // Grandfathered / unlimited events: show subtle badge in card mode, hide in compact banner mode
  if (seatUsage.is_unlimited || seatUsage.total_free_allowance === null) {
    if (variant === 'banner') return null
    return (
      <div className="brutalist-card">
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-border/40">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-copper">
            ACCESS_SEATS // GRANDFATHERED
          </p>
          <InfinityIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        </div>
        <p className="font-sans text-xs text-muted-foreground leading-relaxed">
          <span className="font-bold text-foreground">
            {seatUsage.free_access_seats.toLocaleString('en-NG')}
          </span>{' '}
          free seats issued
          {seatUsage.paid_access_seats > 0 && (
            <>
              {' '}·{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {seatUsage.paid_access_seats.toLocaleString('en-NG')}
              </span>{' '}
              paid seats
            </>
          )}
          . Unlimited complimentary seat allowance active on this event.
        </p>
      </div>
    )
  }

  const totalAllowance = seatUsage.total_free_allowance
  const usedFree = seatUsage.free_access_seats
  const remainingFree = seatUsage.remaining_free_seats ?? Math.max(0, totalAllowance - usedFree)
  const pct = totalAllowance > 0 ? Math.min(100, Math.round((usedFree / totalAllowance) * 100)) : 0
  const isAtLimit = remainingFree === 0
  const isNearLimit = !isAtLimit && pct >= 80

  const barColorClass = isAtLimit
    ? 'bg-red-600 dark:bg-red-400'
    : isNearLimit
      ? 'bg-amber-500'
      : 'bg-emerald-600 dark:bg-emerald-400'

  const statusTextClass = isAtLimit
    ? 'text-red-600 dark:text-red-400'
    : isNearLimit
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-emerald-600 dark:text-emerald-400'

  if (variant === 'banner') {
    return (
      <>
        <div className="mb-6 rounded-2xl border border-border/50 bg-card/50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Users className="h-3.5 w-3.5 text-copper shrink-0" />
              <span className="font-sans font-bold text-foreground">
                Free / Complimentary Seats:{' '}
                <span className={`font-mono ${statusTextClass}`}>
                  {usedFree.toLocaleString('en-NG')} / {totalAllowance.toLocaleString('en-NG')}
                </span>
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">
                ({remainingFree.toLocaleString('en-NG')} remaining)
              </span>
              {seatUsage.paid_access_seats > 0 && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold">
                  {seatUsage.paid_access_seats.toLocaleString('en-NG')} paid seats (no cap)
                </span>
              )}
            </div>
            <div className="h-1.5 w-full max-w-md rounded-full bg-secondary overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${barColorClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {canPurchase && (
            <Button
              type="button"
              variant={isAtLimit ? 'copper' : 'outline'}
              size="sm"
              onClick={() => setModalOpen(true)}
              className="gap-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add +{seatUsage.block_size} Seats ({formatKoboAsNGN(seatUsage.block_price_kobo)})
            </Button>
          )}
        </div>

        <BuyCapacityModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          eventId={eventId}
          blockSize={seatUsage.block_size}
          blockPriceKobo={seatUsage.block_price_kobo}
        />
      </>
    )
  }

  return (
    <>
      <div className="brutalist-card space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border/40">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-copper">
            FREE_SEAT_ALLOWANCE
          </p>
          <span className={`font-mono text-xs font-bold ${statusTextClass}`}>
            {remainingFree.toLocaleString('en-NG')} LEFT
          </span>
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="font-display text-3xl font-bold text-foreground">
              {usedFree.toLocaleString('en-NG')}{' '}
              <span className="text-base font-mono text-muted-foreground font-normal">
                / {totalAllowance.toLocaleString('en-NG')} seats
              </span>
            </span>
            <span className="font-mono text-xs text-muted-foreground">{pct}%</span>
          </div>

          <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${barColorClass}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <p className="font-sans text-xs text-muted-foreground leading-relaxed">
          Includes {seatUsage.included_free_seats ?? 100} free seats
          {seatUsage.purchased_free_seats > 0 &&
            ` + ${seatUsage.purchased_free_seats.toLocaleString('en-NG')} purchased seats`}
          . Counts party size across accepted free RSVPs, 100%-coupon passes, and manual invites.
          Paid tickets ({seatUsage.paid_access_seats.toLocaleString('en-NG')}) never consume this allowance.
        </p>

        {canPurchase && (
          <Button
            type="button"
            variant="copper"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-full h-10 text-xs font-bold gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add +{seatUsage.block_size} Seats ({formatKoboAsNGN(seatUsage.block_price_kobo)})
          </Button>
        )}

        {purchases.filter((p) => p.status === 'paid').length > 0 && (
          <div className="pt-3 border-t border-border/40 space-y-1.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Receipt className="h-3 w-3 text-copper" />
              Purchased Capacity Blocks
            </p>
            {purchases
              .filter((p) => p.status === 'paid')
              .slice(0, 3)
              .map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-[11px] font-mono text-muted-foreground"
                >
                  <span>+{p.seats_added} seats</span>
                  <span className="text-foreground font-semibold">
                    {formatKoboAsNGN(p.amount_kobo)}
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>

      <BuyCapacityModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        eventId={eventId}
        blockSize={seatUsage.block_size}
        blockPriceKobo={seatUsage.block_price_kobo}
      />
    </>
  )
}
