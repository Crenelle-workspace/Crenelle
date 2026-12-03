import Image from "next/image";
import Link from "next/link";
import { Instagram, Linkedin } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  COMPANY_LEGAL_NAME,
  COMPANY_LOCATION,
  COMPANY_SUPPORT_EMAIL,
} from "@/lib/company";

/**
 * Site footer.
 *
 * Shared by every public surface (landing page, and later /privacy, /terms and
 * the public event pages), so it only ever needs changing in one place.
 *
 * Design tokens follow design.md §7: dark glass surface (`bg-card/40` with a
 * `border-t border-border/40`), copper hover accents, monospace metadata line.
 *
 * Deliberately kept small. A footer full of links to pages that do not exist
 * reads worse than a short honest one — so this only lists what is real. Add
 * columns back as the pages appear (see LEGAL_LINKS below).
 *
 * Section anchors are absolute (`/#features`) so they still resolve when this
 * footer renders on a page other than the landing page.
 */

const CONTACT_EMAIL = COMPANY_SUPPORT_EMAIL;

// Digits only, international format without the leading "+", as wa.me requires.
const WHATSAPP_NUMBER = "2349014724115";
const WHATSAPP_DISPLAY = "+234 901 472 4115";

// ⚠️ PLACEHOLDER URLS — these are guesses at the handle, NOT confirmed accounts.
// Replace every one before this ships, or visitors will be sent to a profile
// that does not exist (or to someone else's). Set an href to "#" to hide that
// icon entirely.
const SOCIAL_LINKS = [
  { label: "LinkedIn", href: "#", icon: "linkedin" as const },
  { label: "Instagram", href: "#", icon: "instagram" as const },
  { label: "TikTok", href: "#", icon: "tiktok" as const },
];

const PRODUCT_LINKS: Array<[string, string]> = [
  ["/#showcase", "Formats"],
  ["/#features", "Features"],
  ["/#lifecycle", "How it works"],
  ["/pricing", "Pricing"],
  ["/faq", "FAQ"],
];

const COMPANY_LINKS: Array<[string, string]> = [
  ["/about", "About & Team"],
  [`mailto:${CONTACT_EMAIL}`, "Support"],
];

const LEGAL_LINKS: Array<[string, string]> = [
  ["/privacy", "Privacy policy"],
  ["/terms", "Terms & conditions"],
];

/** Lucide dropped its brand icons, so TikTok is inlined. */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.03 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

function SocialIcon({
  icon,
  className,
}: {
  icon: "instagram" | "linkedin" | "tiktok";
  className?: string;
}) {
  if (icon === "tiktok") return <TikTokIcon className={className} />;
  if (icon === "instagram") return <Instagram className={className} />;
  return <Linkedin className={className} />;
}

function ColumnHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70">
      {children}
    </h3>
  );
}

export function SiteFooter({ className }: { className?: string }) {
  const year = new Date().getFullYear();
  const socials = SOCIAL_LINKS.filter((s) => s.href !== "#");

  return (
    <footer
      className={cn(
        "relative border-t border-border/40 bg-card/40 px-6 md:px-12 pt-16 pb-10 overflow-hidden",
        className
      )}
    >
      {/* Ambient copper glow — matches the page atmosphere (design.md §4) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center select-none"
      >
        <div className="w-[70vw] h-[18vw] rounded-full bg-copper/5 blur-[150px] translate-y-1/2" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-8">
          {/* ── Brand ── */}
          <div className="md:col-span-4 space-y-6">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Crenelle — home">
              <Image
                src="/Brand Logos/CRENELLE ICON W.png"
                alt=""
                width={28}
                height={28}
                className="h-6 w-auto hidden dark:block object-contain"
              />
              <Image
                src="/Brand Logos/CRENELLE ICON.png"
                alt=""
                width={28}
                height={28}
                className="h-6 w-auto block dark:hidden object-contain"
              />
              <Image
                src="/Brand Logos/CRENELLE WORDMARK W.png"
                alt="Crenelle"
                width={116}
                height={16}
                className="h-3.5 w-auto hidden dark:block object-contain"
              />
              <Image
                src="/Brand Logos/CRENELLE WORDMARK B.png"
                alt="Crenelle"
                width={116}
                height={16}
                className="h-3.5 w-auto block dark:hidden object-contain"
              />
            </Link>

            <p className="font-sans text-sm text-muted-foreground leading-relaxed max-w-sm">
              QR access control and guest management for events. Issue passes,
              scan at the door, and know exactly who came — no hardware
              required.
            </p>

            <p className="font-sans text-xs text-muted-foreground/80 leading-relaxed max-w-sm">
              Operated by{" "}
              <span className="text-foreground/90 font-medium">
                {COMPANY_LEGAL_NAME}
              </span>
              , {COMPANY_LOCATION}.
            </p>

            {socials.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="w-9 h-9 rounded-full border border-border/50 flex items-center justify-center text-muted-foreground hover:text-copper hover:border-copper/40 transition-colors duration-300"
                  >
                    <SocialIcon icon={s.icon} className="w-4 h-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* ── Product ── */}
          <div className="md:col-span-2 space-y-4">
            <ColumnHeading>Product</ColumnHeading>
            <ul className="space-y-2.5">
              {PRODUCT_LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="font-sans text-sm text-muted-foreground hover:text-copper transition-colors duration-300"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Company ── */}
          <div className="md:col-span-2 space-y-4">
            <ColumnHeading>Company</ColumnHeading>
            <ul className="space-y-2.5">
              {COMPANY_LINKS.map(([href, label]) => (
                <li key={href}>
                  {href.startsWith("mailto:") ? (
                    <a
                      href={href}
                      className="font-sans text-sm text-muted-foreground hover:text-copper transition-colors duration-300"
                    >
                      {label}
                    </a>
                  ) : (
                    <Link
                      href={href}
                      className="font-sans text-sm text-muted-foreground hover:text-copper transition-colors duration-300"
                    >
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* ── Legal ── */}
          <div className="md:col-span-2 space-y-4">
            <ColumnHeading>Legal</ColumnHeading>
            <ul className="space-y-2.5">
              {LEGAL_LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="font-sans text-sm text-muted-foreground hover:text-copper transition-colors duration-300"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Get in touch ── */}
          <div className="md:col-span-2 space-y-4">
            <ColumnHeading>Get in touch</ColumnHeading>
            <div className="space-y-2.5">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="block font-sans text-sm font-semibold text-foreground hover:text-copper transition-colors duration-300 break-all"
              >
                {CONTACT_EMAIL}
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block font-sans text-sm text-muted-foreground hover:text-copper transition-colors duration-300"
              >
                {WHATSAPP_DISPLAY}
                <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/50 mt-0.5">
                  WhatsApp
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* ── Bottom bar ── */}
        <div className="mt-14 pt-8 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/60">
            © {year} {COMPANY_LEGAL_NAME}. All rights reserved.
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/50">
            {COMPANY_LOCATION}
          </span>
        </div>

        {/* ── Monumental Studio Wordmark Band ── */}
        <div
          aria-hidden="true"
          className="mt-12 pt-4 select-none pointer-events-none overflow-hidden [mask-image:linear-gradient(to_bottom,black_25%,transparent_100%)]"
        >
          <Image
            src="/Brand Logos/CRENELLE WORDMARK W.png"
            alt=""
            width={1400}
            height={220}
            className="w-full h-auto hidden dark:block opacity-[0.11] object-contain"
          />
          <Image
            src="/Brand Logos/CRENELLE WORDMARK B.png"
            alt=""
            width={1400}
            height={220}
            className="w-full h-auto block dark:hidden opacity-[0.09] object-contain"
          />
        </div>
      </div>
    </footer>
  );
}
