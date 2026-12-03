import type { Metadata } from "next";
import Link from "next/link";
import {
  Check,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  Building2,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { PricingCalculator } from "@/components/pricing/pricing-calculator";
import { PRO_EVENT_PACK_FEATURES } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing — Simple Event Ticketing & Capacity | Crenelle",
  description:
    "Start free with up to 100 guests. Add 100 guest spaces for ₦5,000. Paid tickets are 3% platform fee (capped at ₦10,000) plus Paystack processing in NGN.",
};

const EVENT_MODES = [
  {
    name: "Free Events",
    price: "₦0",
    period: "first 100 confirmed seats",
    description:
      "For private invites, weddings, meetups, community salons, and free RSVP events.",
    features: [
      "First 100 confirmed access seats free",
      "Add 100 extra seats for ₦5,000 from your dashboard",
      "Unlimited events — no monthly subscription",
      "Unique, scan-once QR entry passes",
      "1-click browser scanner links (no app needed)",
      "Invitations, reminders, waitlists & CSV/PDF reports",
    ],
    cta: "Start Free",
    href: "/signup",
    highlight: false,
  },
  {
    name: "Paid Events",
    price: "3%",
    period: "per paid ticket + Paystack processing",
    description:
      "For conferences, concerts, workshops, and ticketed experiences settled directly to your Nigerian bank.",
    features: [
      "No setup fee or capacity block charge",
      "Crenelle fee capped at ₦10,000 per checkout",
      "Ticket buyer pays checkout fee by default",
      "Direct NGN Paystack bank settlement (T+1)",
      "Multi-tier tickets, coupons & capacity caps",
      "Full attendance & financial reports (PDF/CSV)",
    ],
    cta: "Create Paid Event",
    href: "/signup",
    highlight: true,
  },
  {
    name: "Mixed Events",
    price: "Auto",
    period: "combines both rules automatically",
    description:
      "For events mixing paid ticket tiers with complimentary VIP, speaker, press, or 100%-coupon guests.",
    features: [
      "Paid tickets (after discounts) attract 3% + processing",
      "First 100 complimentary / ₦0 seats included free",
      "Extra complimentary seats: ₦5,000 per 100 seats",
      "Cancelling unused passes releases seats immediately",
      "Co-host team roles (Viewer, Scanner Mgr, Co-Organiser)",
      "All Crenelle Core features included at no extra cost",
    ],
    cta: "Launch Mixed Event",
    href: "/signup",
    highlight: false,
  },
];

const COMPARISON_ROWS = [
  { feature: "Included free / complimentary seats", free: "100 confirmed seats", paid: "100 complimentary seats", mixed: "100 complimentary seats" },
  { feature: "Additional ₦0 capacity blocks", free: "₦5,000 / 100 seats", paid: "₦5,000 / 100 comp seats", mixed: "₦5,000 / 100 comp seats" },
  { feature: "Paid-ticket platform fee", free: "—", paid: "3% (capped at ₦10,000)", mixed: "3% (capped at ₦10,000)" },
  { feature: "Paystack processing fee (NGN)", free: "—", paid: "1.5% + ₦100 (cap ₦2,000)", mixed: "1.5% + ₦100 (cap ₦2,000)" },
  { feature: "Direct Nigerian bank settlement", free: "—", paid: "Automatic (T+1, NGN)", mixed: "Automatic (T+1, NGN)" },
  { feature: "QR access passes & browser scanner", free: "Included", paid: "Included", mixed: "Included" },
  { feature: "Custom questions, waitlists & coupons", free: "Included", paid: "Included", mixed: "Included" },
  { feature: "Co-host team roles", free: "Included", paid: "Included", mixed: "Included" },
  { feature: "Email invites, reminders & exports", free: "Included", paid: "Included", mixed: "Included" },
];

const MANAGED_SERVICES = [
  "On-site check-in staff & ushers",
  "Hardware devices, printers & badge production",
  "Dedicated event-day technical support",
  "API access, SSO & contractual SLAs",
  "Custom security or compliance reviews",
  "High-volume negotiated commission rates",
];

export default function PricingPage() {
  return (
    <div className="bg-background text-foreground min-h-screen flex flex-col font-['Inter',ui-sans-serif,system-ui,sans-serif] selection:bg-copper/30 selection:text-white overflow-x-hidden w-full">
      {/* Background atmosphere glows - contained safely to prevent horizontal overflow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0">
        <div className="absolute -top-[10%] -right-[10%] w-[55vw] max-w-150 h-[55vw] max-h-150 rounded-full bg-copper/8 dark:bg-copper/5 blur-[140px]" />
        <div className="absolute top-[35%] -left-[10%] w-[50vw] max-w-130 h-[50vw] max-h-130 rounded-full bg-amber-500/6 dark:bg-amber-500/4 blur-[130px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[6rem_6rem] opacity-35 dark:opacity-10" />
      </div>

      <SiteHeader />

      <main className="flex-1 relative z-10 pt-32 md:pt-40 pb-20 w-full max-w-7xl mx-auto px-6 md:px-12 space-y-24 md:space-y-32">
        {/* ── HERO SECTION ── */}
        <section className="max-w-4xl mx-auto text-center space-y-6 pt-4">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.08] text-foreground">
            Start free with up to{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-copper to-amber-400">
              100 guests.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            For larger free events, add 100 guest spaces for ₦5,000. For paid tickets, Crenelle
            charges a 3% platform fee (capped at ₦10,000) plus secure Paystack processing. Mixed
            events automatically combine both rules.
          </p>

          <p className="text-xs sm:text-sm font-mono text-muted-foreground/90 max-w-2xl mx-auto">
            Every event includes QR passes, browser scanning, guest management, team access,
            reminders and reporting. No subscription required.
          </p>
        </section>

        {/* ── PRICING CARDS ── */}
        <section className="w-full max-w-full">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
            {EVENT_MODES.map((tier, idx) => (
              <div
                key={idx}
                className={`relative rounded-3xl border flex flex-col justify-between p-8 md:p-10 transition-all duration-300 ${
                  tier.highlight
                    ? "border-copper bg-card/80 shadow-2xl shadow-copper/10 ring-1 ring-copper/50"
                    : "border-border/50 bg-card/50 backdrop-blur-xl hover:border-copper/40"
                }`}
              >
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-bold text-foreground">{tier.name}</h3>
                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed min-h-10">
                      {tier.description}
                    </p>
                  </div>

                  <div className="pt-2 pb-4 border-y border-border/40">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl md:text-5xl font-black text-foreground">
                        {tier.price}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground">
                        / {tier.period}
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-3 text-sm">
                    {tier.features.map((feat, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-3 text-muted-foreground">
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-foreground/90 text-xs sm:text-sm">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8 mt-8 border-t border-border/40">
                  <Link
                    href={tier.href}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-6 font-sans text-xs font-bold transition-all duration-300 shadow-md ${
                      tier.highlight
                        ? "bg-copper text-white hover:bg-copper-light"
                        : "bg-foreground text-background hover:bg-copper hover:text-white"
                    }`}
                  >
                    {tier.cta}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── CALCULATOR SECTION ── */}
        <section className="max-w-4xl mx-auto w-full">
          <PricingCalculator />
        </section>

        {/* ── COMPARISON MATRIX TABLE ── */}
        <section className="w-full max-w-5xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">
              One Simple Pricing Engine
            </h2>
            <p className="text-sm text-muted-foreground">
              All core capabilities are included in every event mode — no hidden feature paywalls.
            </p>
          </div>

          <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl overflow-hidden shadow-xl w-full max-w-full">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse min-w-140">
                <thead>
                  <tr className="border-b border-border/50 bg-card/80 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    <th className="p-4 md:p-5 font-bold">Capability</th>
                    <th className="p-4 md:p-5 font-bold">Free Events</th>
                    <th className="p-4 md:p-5 font-bold text-copper">Paid Events</th>
                    <th className="p-4 md:p-5 font-bold">Mixed Events</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-xs md:text-sm">
                  {COMPARISON_ROWS.map((row, idx) => (
                    <tr key={idx} className="hover:bg-card/40 transition-colors">
                      <td className="p-4 md:p-5 font-semibold text-foreground">{row.feature}</td>
                      <td className="p-4 md:p-5 text-muted-foreground">{row.free}</td>
                      <td className="p-4 md:p-5 font-medium text-foreground">{row.paid}</td>
                      <td className="p-4 md:p-5 text-muted-foreground">{row.mixed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── PROFESSIONAL EVENT PACK (COMING SOON) ── */}
        <section
          id="professional-event-pack"
          className="w-full max-w-5xl mx-auto scroll-mt-28 rounded-3xl border border-copper/40 bg-linear-to-br from-copper/10 via-card/60 to-card/50 backdrop-blur-xl p-8 md:p-10 space-y-6 shadow-xl"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-border/40 pb-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-copper bg-copper/15 border border-copper/30 px-3 py-1 rounded-full font-bold">
                <Sparkles className="w-3 h-3" />
                Optional Add-On · Coming Soon
              </span>
              <h3 className="text-2xl md:text-3xl font-black text-foreground">
                Professional Event Pack
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
                Additive white-label and campaign tools for flagship events — never locks or removes anything in Crenelle Core.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-3 shrink-0">
              <div className="md:text-right">
                <span className="text-3xl font-black text-foreground">₦20,000</span>
                <span className="block font-mono text-[11px] text-muted-foreground">
                  / event (planned)
                </span>
              </div>
              <Link
                href="mailto:support@crenelle.org?subject=Professional%20Event%20Pack%20Early%20Access%20-%20Crenelle"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-copper text-white px-6 py-3 text-xs font-bold hover:bg-copper-light transition-colors shrink-0 shadow-md"
              >
                Request Early Access
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            {PRO_EVENT_PACK_FEATURES.map((feature) => (
              <div key={feature} className="flex items-start gap-2.5 text-foreground/90">
                <Sparkles className="w-4 h-4 text-copper shrink-0 mt-0.5" />
                <span>{feature}</span>
              </div>
            ))}
          </div>

          <p className="text-[11px] font-mono text-muted-foreground pt-2 border-t border-border/30">
            Available as an optional per-event upgrade once released. Every Core capability stays included across Free, Paid, and Mixed events.
          </p>
        </section>

        {/* ── MANAGED & ENTERPRISE SERVICES ── */}
        <section className="w-full max-w-5xl mx-auto rounded-3xl border border-border/60 bg-card/50 p-8 md:p-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-6">
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-widest text-copper font-bold">
                Optional Managed &amp; Enterprise Services
              </p>
              <h3 className="text-2xl font-black text-foreground">
                Running a large self-service event? You never need to contact sales.
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
                Custom quotes apply only when your event requires human coordination, hardware, or contractual terms.
              </p>
            </div>
            <Link
              href="mailto:support@crenelle.org?subject=Managed%20Services%20Inquiry%20-%20Crenelle"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-foreground text-background px-6 py-3 text-xs font-bold hover:bg-copper hover:text-white transition-colors shrink-0"
            >
              Request Managed Support
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm">
            {MANAGED_SERVICES.map((service) => (
              <div key={service} className="flex items-center gap-2.5 text-foreground/90">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{service}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── TRUST HIGHLIGHTS ── */}
        <section className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div className="p-6 rounded-2xl border border-border/40 bg-card/40 space-y-2">
            <CreditCard className="w-6 h-6 text-copper mx-auto" />
            <h4 className="font-bold text-foreground">No Subscription Lock-In</h4>
            <p className="text-xs text-muted-foreground">Start with 100 free confirmed seats and pay only when you scale or sell tickets.</p>
          </div>
          <div className="p-6 rounded-2xl border border-border/40 bg-card/40 space-y-2">
            <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h4 className="font-bold text-foreground">Direct NGN Bank Settlements</h4>
            <p className="text-xs text-muted-foreground">Paid ticket revenue settles directly to your Nigerian bank account on a T+1 schedule.</p>
          </div>
          <div className="p-6 rounded-2xl border border-border/40 bg-card/40 space-y-2">
            <Building2 className="w-6 h-6 text-copper mx-auto" />
            <h4 className="font-bold text-foreground">₦10,000 Fee Cap</h4>
            <p className="text-xs text-muted-foreground">Crenelle&rsquo;s 3% platform portion is capped at ₦10,000 per checkout (Paystack processing separate).</p>
          </div>
        </section>

        {/* ── CALL TO ACTION ── */}
        <section className="max-w-4xl mx-auto text-center pb-8">
          <div className="rounded-3xl border border-copper/30 bg-linear-to-b from-copper/15 to-transparent p-10 md:p-14 space-y-6 overflow-hidden">
            <h2 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">
              Have questions about payouts, free capacity, or mixed events?
            </h2>
            <p className="text-sm md:text-base text-muted-foreground max-w-xl mx-auto">
              We&rsquo;ve answered common host questions about NGN bank setups, attendee refunds, and capacity blocks.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link
                href="/faq"
                className="inline-flex items-center gap-2 bg-foreground text-background font-sans text-xs font-bold px-8 py-3.5 rounded-full hover:bg-copper hover:text-white transition-all duration-300 shadow-xl"
              >
                Read the FAQ
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground px-6 py-3.5 transition-colors"
              >
                Create Free Account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
