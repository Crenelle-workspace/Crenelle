"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { calculatePaymentBreakdown, formatKoboAsNGN } from "@/lib/paystack";
import {
  calculateExtraSeatBlocksNeeded,
  calculateFreeCapacityCostKobo,
  DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
  DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
  DEFAULT_INCLUDED_FREE_SEATS,
  DEFAULT_PLATFORM_FEE_CAP_KOBO,
  DEFAULT_PLATFORM_FEE_PERCENT,
} from "@/lib/pricing";

type EventMode = "paid" | "free" | "mixed";

export function PricingCalculator() {
  const [mode, setMode] = useState<EventMode>("paid");
  const [ticketPriceNgn, setTicketPriceNgn] = useState<number>(10000);
  const [paidAttendees, setPaidAttendees] = useState<number>(100);
  const [freeAttendees, setFreeAttendees] = useState<number>(100);

  const ticketPriceKobo = Math.max(0, ticketPriceNgn) * 100;
  const breakdown = calculatePaymentBreakdown(
    ticketPriceKobo,
    DEFAULT_PLATFORM_FEE_PERCENT,
    0,
    {
      platformFeeCapKobo: DEFAULT_PLATFORM_FEE_CAP_KOBO,
      feeBearer: "buyer",
    },
  );

  const effectiveFreeSeats = mode === "paid" ? 0 : freeAttendees;
  const extraBlocks = calculateExtraSeatBlocksNeeded(
    effectiveFreeSeats,
    DEFAULT_INCLUDED_FREE_SEATS,
    DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
  );
  const freeCapacityCostKobo = calculateFreeCapacityCostKobo(effectiveFreeSeats, {
    includedSeats: DEFAULT_INCLUDED_FREE_SEATS,
    blockSize: DEFAULT_EXTRA_SEAT_BLOCK_SIZE,
    blockPriceKobo: DEFAULT_EXTRA_SEAT_BLOCK_PRICE_KOBO,
  });

  const totalOrganiserTicketPayoutKobo =
    mode === "free" ? 0 : breakdown.organiserPayoutKobo * paidAttendees;
  const totalBuyerSpendKobo =
    mode === "free" ? 0 : breakdown.totalAmountKobo * paidAttendees;

  return (
    <div className="w-full max-w-full rounded-3xl border border-copper/30 bg-card/60 backdrop-blur-xl p-6 sm:p-8 md:p-12 shadow-xl space-y-8 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div className="space-y-1">
          <h3 className="text-xl sm:text-2xl font-black text-foreground">
            Event Pricing &amp; Payout Calculator
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Exact NGN checkout preview — matches what attendees pay and what settles to your bank.
          </p>
        </div>

        {/* Event Mode Toggle */}
        <div className="flex items-center self-start sm:self-auto rounded-full bg-secondary/80 p-1 border border-border/50 shrink-0">
          {(
            [
              { id: "free", label: "Free" },
              { id: "paid", label: "Paid" },
              { id: "mixed", label: "Mixed" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={cn(
                "px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer",
                mode === item.id
                  ? "bg-foreground text-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Sliders and Controls */}
        <div className="space-y-6 w-full max-w-full">
          {mode !== "free" && (
            <>
              {/* Ticket Price */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm font-semibold">
                  <label htmlFor="ticket-price-input" className="text-foreground">
                    Ticket Price (NGN)
                  </label>
                  <span className="font-mono text-copper font-bold text-base">
                    {formatKoboAsNGN(ticketPriceKobo)}
                  </span>
                </div>
                <input
                  id="ticket-price-input"
                  type="range"
                  min={1000}
                  max={500000}
                  step={1000}
                  value={ticketPriceNgn}
                  onChange={(e) => setTicketPriceNgn(Number(e.target.value))}
                  className="w-full accent-[#BF8430] bg-secondary rounded-lg h-2 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                  <span>₦1,000</span>
                  <span>₦500,000</span>
                </div>
              </div>

              {/* Paid Attendees Count */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm font-semibold">
                  <label htmlFor="attendees-input" className="text-foreground">
                    Paid Tickets Sold
                  </label>
                  <span className="font-mono text-copper font-bold text-base">
                    {paidAttendees.toLocaleString("en-NG")} tickets
                  </span>
                </div>
                <input
                  id="attendees-input"
                  type="range"
                  min={10}
                  max={1000}
                  step={10}
                  value={paidAttendees}
                  onChange={(e) => setPaidAttendees(Number(e.target.value))}
                  className="w-full accent-[#BF8430] bg-secondary rounded-lg h-2 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                  <span>10 tickets</span>
                  <span>1,000 tickets</span>
                </div>
              </div>
            </>
          )}

          {mode !== "paid" && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-sm font-semibold">
                <label htmlFor="free-attendees-input" className="text-foreground">
                  {mode === "mixed"
                    ? "Complimentary / Free Seats"
                    : "Confirmed Access Seats"}
                </label>
                <span className="font-mono text-copper font-bold text-base">
                  {freeAttendees.toLocaleString("en-NG")} seats
                </span>
              </div>
              <input
                id="free-attendees-input"
                type="range"
                min={20}
                max={2000}
                step={20}
                value={freeAttendees}
                onChange={(e) => setFreeAttendees(Number(e.target.value))}
                className="w-full accent-[#BF8430] bg-secondary rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                <span>20 seats</span>
                <span>2,000 seats</span>
              </div>
            </div>
          )}

          <div className="p-4 rounded-xl bg-copper/5 border border-copper/20 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-copper shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              {mode === "free"
                ? "Your first 100 confirmed access seats are free. Add blocks of 100 seats for ₦5,000 instantly from your event dashboard."
                : "Buyers pay the checkout fee by default so you keep 100% of your ticket price. Crenelle's 3% fee is capped at ₦10,000 per checkout."}
            </p>
          </div>
        </div>

        {/* Calculation Result Breakdown Card */}
        <div className="rounded-2xl border border-border/60 bg-background/80 p-6 md:p-8 space-y-6 shadow-inner w-full max-w-full">
          {mode === "free" ? (
            <>
              <div className="space-y-1">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Total Event Capacity Cost
                </p>
                <p className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatKoboAsNGN(freeCapacityCostKobo)}
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-border/40 text-xs font-sans">
                <div className="flex justify-between text-muted-foreground">
                  <span>Included Free Allowance</span>
                  <span className="font-mono font-semibold text-foreground">
                    100 seats (₦0)
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Additional 100-Seat Blocks Needed</span>
                  <span className="font-mono font-semibold text-foreground">
                    {extraBlocks} × ₦5,000
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Platform Fee on Free Registrations</span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    ₦0
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Your Net Payout (100% of Ticket Value)
                </p>
                <p className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatKoboAsNGN(totalOrganiserTicketPayoutKobo)}
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-border/40 text-xs font-sans">
                <div className="flex justify-between text-muted-foreground">
                  <span>Attendee Pays per Ticket</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatKoboAsNGN(breakdown.totalAmountKobo)}
                  </span>
                </div>

                <div className="flex justify-between text-muted-foreground">
                  <span>
                    Crenelle Platform Fee (3%
                    {breakdown.isPlatformFeeCapped ? " · ₦10k cap applied" : ""})
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatKoboAsNGN(breakdown.netCrenelleRevenueKobo)}
                  </span>
                </div>

                <div className="flex justify-between text-muted-foreground">
                  <span>Paystack Processing (per ticket)</span>
                  <span className="font-mono font-semibold text-muted-foreground">
                    {formatKoboAsNGN(breakdown.paystackFeeKobo)}
                  </span>
                </div>

                <div className="flex justify-between text-muted-foreground">
                  <span>Total Buyer Checkout Volume</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatKoboAsNGN(totalBuyerSpendKobo)}
                  </span>
                </div>

                {mode === "mixed" && (
                  <div className="flex justify-between pt-2 border-t border-border/40 text-muted-foreground">
                    <span>
                      Complimentary Seats ({freeAttendees} seats · {extraBlocks} extra block
                      {extraBlocks === 1 ? "" : "s"})
                    </span>
                    <span className="font-mono font-semibold text-copper">
                      {formatKoboAsNGN(freeCapacityCostKobo)}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}

          <div className="pt-4 border-t border-border/40 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
              <ShieldCheck className="w-3.5 h-3.5 text-copper" />
              NGN Paystack Settlement (T+1)
            </div>
            <a
              href="/signup"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-copper hover:underline underline-offset-4"
            >
              Start Hosting <ArrowRight className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
