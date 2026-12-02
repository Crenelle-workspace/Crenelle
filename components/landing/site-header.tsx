"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  user?: unknown;
  className?: string;
}

const NAV_LINKS = [
  { href: "/#showcase", label: "Formats" },
  { href: "/#features", label: "Features" },
  { href: "/#lifecycle", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
];

export function SiteHeader({ user, className }: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const isLinkActive = (href: string) => {
    if (href.startsWith("/#")) {
      return false;
    }
    return pathname === href;
  };

  return (
    <header className={cn("fixed top-4 inset-x-4 md:inset-x-8 z-50 pointer-events-none", className)}>
      <div
        className={cn(
          "pointer-events-auto max-w-6xl mx-auto border border-border/55 dark:border-white/12 bg-background/75 backdrop-blur-2xl shadow-[0_12px_40px_rgba(12,11,9,0.14)] transition-all duration-300",
          mobileMenuOpen ? "rounded-[1.75rem] px-5 md:px-7 py-3.5" : "rounded-full px-5 md:px-7 py-2.5"
        )}
      >
        <div className="flex items-center justify-between gap-4">
          {/* ── Brand Logo (Horizontal Icon + Wordmark Lockup) ── */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0" aria-label="Crenelle — home">
            <Image
              src="/Brand Logos/CRENELLE ICON W.png"
              alt=""
              width={28}
              height={28}
              className="h-6 w-auto hidden dark:block object-contain"
              priority
            />
            <Image
              src="/Brand Logos/CRENELLE ICON.png"
              alt=""
              width={28}
              height={28}
              className="h-6 w-auto block dark:hidden object-contain"
              priority
            />
            <Image
              src="/Brand Logos/CRENELLE WORDMARK W.png"
              alt="Crenelle"
              width={116}
              height={16}
              className="h-3.5 md:h-4 w-auto hidden dark:block object-contain"
              priority
            />
            <Image
              src="/Brand Logos/CRENELLE WORDMARK B.png"
              alt="Crenelle"
              width={116}
              height={16}
              className="h-3.5 md:h-4 w-auto block dark:hidden object-contain"
              priority
            />
          </Link>

          {/* ── Desktop Navigation ── */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-7 font-sans text-xs font-semibold" aria-label="Main Navigation">
            {NAV_LINKS.map(({ href, label }) => {
              const active = isLinkActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative py-1 transition-colors duration-200 group",
                    active
                      ? "text-copper-ink font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "absolute bottom-0 left-0 h-0.5 bg-copper transition-all duration-300 rounded-full",
                      active ? "w-full" : "w-0 group-hover:w-full"
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          {/* ── Desktop Actions ── */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <ModeToggle />
            {user ? (
              <Link
                href="/home"
                className="inline-flex items-center justify-center rounded-full bg-foreground text-background font-sans text-xs font-bold px-6 py-2.5 hover:bg-copper hover:text-white transition-all duration-300 shadow-sm"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-full border border-border/60 text-foreground font-sans text-xs font-bold px-5 py-2.5 hover:border-copper/50 hover:text-copper-ink transition-all duration-300"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-full bg-foreground text-background font-sans text-xs font-bold px-6 py-2.5 hover:bg-copper hover:text-white transition-all duration-300 shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* ── Mobile Menu Toggle Button ── */}
          <div className="flex md:hidden items-center gap-2.5">
            <ModeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="w-9 h-9 rounded-full border border-border/60 flex items-center justify-center text-foreground hover:text-copper-ink hover:border-copper/50 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* ── Mobile Dropdown Drawer ── */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border/40 mt-3.5 pt-4 pb-2 space-y-4 animate-in fade-in-50 slide-in-from-top-2 duration-200">
            <nav className="flex flex-col space-y-1.5 font-sans text-sm font-semibold">
              {NAV_LINKS.map(({ href, label }) => {
                const active = isLinkActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "px-3 py-2 rounded-full transition-colors",
                      active
                        ? "text-copper-ink bg-copper/10 font-bold"
                        : "text-muted-foreground hover:text-foreground hover:bg-card/60"
                    )}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-border/30 flex flex-col gap-2">
              {user ? (
                <Link
                  href="/home"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-foreground text-background font-sans text-xs font-bold py-3 hover:bg-copper hover:text-white transition-colors"
                >
                  Go to Dashboard
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-foreground text-background font-sans text-xs font-bold py-3 hover:bg-copper hover:text-white transition-colors"
                  >
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-border/60 text-foreground font-sans text-xs font-bold py-2.5 hover:border-copper/50 transition-colors"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
