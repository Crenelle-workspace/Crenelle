'use client'

import { useState } from 'react'
import { CreditCard, Loader2, Sparkles, Users, ShieldCheck } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { formatKoboAsNGN } from '@/lib/paystack'
import {
  DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
  DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
} from '@/lib/pricing'

interface BuyCapacityModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  eventId: string
  initialBlocks?: number
  blockSize?: number
  blockPriceKobo?: number
  reasonMessage?: string | null
}

const PRESET_BLOCKS = [1, 2, 5, 10] as const

export function BuyCapacityModal({
  open,
  onOpenChange,
  eventId,
  initialBlocks = 1,
  blockSize = DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
  blockPriceKobo = DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
  reasonMessage,
}: BuyCapacityModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <BuyCapacityModalBody
          key={`${initialBlocks}-${reasonMessage ?? ''}`}
          eventId={eventId}
          initialBlocks={initialBlocks}
          blockSize={blockSize}
          blockPriceKobo={blockPriceKobo}
          reasonMessage={reasonMessage}
        />
      )}
    </Dialog>
  )
}

function BuyCapacityModalBody({
  eventId,
  initialBlocks,
  blockSize,
  blockPriceKobo,
  reasonMessage,
}: {
  eventId: string
  initialBlocks: number
  blockSize: number
  blockPriceKobo: number
  reasonMessage?: string | null
}) {
  const [blocks, setBlocks] = useState<number>(() => Math.max(1, Math.min(500, initialBlocks)))
  const [submitting, setSubmitting] = useState(false)

  const effectiveBlocks = Math.max(1, Math.min(500, blocks))
  const seatsToAdd = effectiveBlocks * blockSize
  const totalKobo = effectiveBlocks * blockPriceKobo

  async function handleCheckout() {
    if (submitting) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/events/${eventId}/capacity/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blocks: effectiveBlocks }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        toast.error(json.error || 'Could not start capacity checkout.')
        setSubmitting(false)
        return
      }
      if (json.authorization_url) {
        window.location.href = json.authorization_url
        return
      }
      toast.error('Unexpected checkout response. Please try again.')
      setSubmitting(false)
    } catch {
      toast.error('Network error while starting checkout.')
      setSubmitting(false)
    }
  }

  return (
    <DialogContent className="bg-background border border-border/60 max-w-md rounded-3xl p-6 sm:p-7">
      <DialogHeader>
        <p className="font-mono text-[10px] uppercase tracking-widest text-copper font-bold mb-1">
          Self-Service Capacity Upgrade
        </p>
        <DialogTitle className="font-sans text-2xl font-bold text-foreground">
          Add Confirmed Guest Spaces
        </DialogTitle>
      </DialogHeader>

      <div className="space-y-5 mt-2">
        {reasonMessage && (
          <div className="rounded-xl border border-copper/30 bg-copper/10 px-4 py-3 text-xs text-foreground leading-relaxed">
            {reasonMessage}
          </div>
        )}

        {/* Quick-select presets */}
        <div className="space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block">
            Select Capacity Pack ({formatKoboAsNGN(blockPriceKobo)} per {blockSize} seats)
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {PRESET_BLOCKS.map((preset) => {
              const isSelected = effectiveBlocks === preset
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBlocks(preset)}
                  className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-copper bg-copper/10 ring-1 ring-copper/40'
                      : 'border-border/50 bg-card/50 hover:border-copper/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-sm font-bold text-foreground">
                      +{(preset * blockSize).toLocaleString('en-NG')} seats
                    </span>
                    <Users className="h-3.5 w-3.5 text-copper" />
                  </div>
                  <p className="font-mono text-xs text-copper font-semibold mt-1">
                    {formatKoboAsNGN(preset * blockPriceKobo)}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Custom block input for larger events (5,000+ self-service supported) */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-card/40 px-4 py-3">
          <div>
            <label
              htmlFor="custom-capacity-blocks"
              className="font-sans text-xs font-semibold text-foreground block"
            >
              Custom number of {blockSize}-seat blocks
            </label>
            <span className="font-mono text-[10px] text-muted-foreground">
              1 to 500 blocks (up to 50,000 extra seats)
            </span>
          </div>
          <input
            id="custom-capacity-blocks"
            type="number"
            min={1}
            max={500}
            value={effectiveBlocks}
            onChange={(e) => {
              const parsed = parseInt(e.target.value || '1', 10)
              setBlocks(Number.isNaN(parsed) ? 1 : Math.max(1, Math.min(500, parsed)))
            }}
            className="w-20 rounded-lg border border-border bg-background px-3 py-1.5 text-right font-mono text-sm font-bold text-foreground focus:border-copper focus:outline-none"
          />
        </div>

        {/* Summary card */}
        <div className="rounded-2xl border border-copper/30 bg-copper/5 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Zero-value seats added immediately</span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              +{seatsToAdd.toLocaleString('en-NG')} seats
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-border/40">
            <span className="font-mono text-xs uppercase tracking-wider font-bold text-foreground">
              Total Due (NGN)
            </span>
            <span className="font-mono text-lg font-black text-copper">
              {formatKoboAsNGN(totalKobo)}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 text-[11px] text-muted-foreground leading-relaxed">
          <Sparkles className="h-3.5 w-3.5 text-copper shrink-0 mt-0.5" />
          <span>
            Applies to this event immediately upon payment confirmation. Cancelling unused guest
            passes releases seats back into your event allowance.
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <Button
            type="button"
            variant="copper"
            disabled={submitting}
            onClick={handleCheckout}
            className="w-full h-11 rounded-full font-sans text-xs font-bold gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting to Paystack…
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4" />
                Pay {formatKoboAsNGN(totalKobo)} &amp; Unlock +{seatsToAdd.toLocaleString('en-NG')} Seats
              </>
            )}
          </Button>

          <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono text-muted-foreground pt-1">
            <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            <span>Secured by Paystack · Instant activation</span>
          </div>
        </div>
      </div>
    </DialogContent>
  )
}
