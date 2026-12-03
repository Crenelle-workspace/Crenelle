'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  TrendingUp,
  Users,
  Calendar,
  CreditCard,
  Activity,
  History,
  Settings,
  ShieldCheck,
  Search,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
} from 'lucide-react'
import { logout } from '@/app/actions/auth'
import { ModeToggle } from '@/components/mode-toggle'
import { AdminCommandPalette } from './admin-command-palette'

export interface AdminConsoleBadges {
  paymentsAlerts: number
  operationsAlerts: number
}

interface AdminConsoleShellProps {
  userEmail: string
  badges: AdminConsoleBadges
  children: React.ReactNode
}

interface NavItem {
  label: string
  href: string
  exact?: boolean
  icon: React.ComponentType<{ className?: string }>
  badge?: number
}

interface NavGroup {
  heading: string
  items: NavItem[]
}

const ROUTE_TITLES: Array<{ match: (p: string) => boolean; title: string; subtitle: string }> = [
  { match: (p) => p === '/admin', title: 'Command Center', subtitle: 'Platform overview & live operational controls' },
  { match: (p) => p.startsWith('/admin/revenue'), title: 'Revenue & Tax Control', subtitle: 'GMV, net fee income, settlements & statutory projections' },
  { match: (p) => p.startsWith('/admin/users'), title: 'Users & Organizers', subtitle: 'Account moderation, KYC subaccounts & custom fee overrides' },
  { match: (p) => p.startsWith('/admin/events'), title: 'Events Control', subtitle: 'Status overrides, seat allowances & emergency door lockdown' },
  { match: (p) => p.startsWith('/admin/payments'), title: 'Payments & Settlements', subtitle: 'Transactions, disputes, capacity blocks & Paystack reconciliation' },
  { match: (p) => p.startsWith('/admin/operations'), title: 'Webhooks, Errors & Health', subtitle: 'Webhook replay, scan errors, email deliverability & system telemetry' },
  { match: (p) => p.startsWith('/admin/audit'), title: 'Admin Audit Log', subtitle: 'Immutable ledger of administrative actions' },
  { match: (p) => p.startsWith('/admin/settings'), title: 'Platform Settings', subtitle: 'Tax rules, pricing rollout schedule & admin access allowlist' },
]

export function AdminConsoleShell({ userEmail, badges, children }: AdminConsoleShellProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  const navGroups: NavGroup[] = [
    {
      heading: 'Overview & Finance',
      items: [
        { label: 'Command Center', href: '/admin', exact: true, icon: LayoutDashboard },
        { label: 'Revenue & Tax', href: '/admin/revenue', icon: TrendingUp },
      ],
    },
    {
      heading: 'Platform Control',
      items: [
        { label: 'Users & Organizers', href: '/admin/users', icon: Users },
        { label: 'Events', href: '/admin/events', icon: Calendar },
        {
          label: 'Payments & Settlements',
          href: '/admin/payments',
          icon: CreditCard,
          badge: badges.paymentsAlerts,
        },
      ],
    },
    {
      heading: 'Operations & Governance',
      items: [
        {
          label: 'Webhooks & Errors',
          href: '/admin/operations',
          icon: Activity,
          badge: badges.operationsAlerts,
        },
        { label: 'Audit Log', href: '/admin/audit', icon: History },
        { label: 'Platform Settings', href: '/admin/settings', icon: Settings },
      ],
    },
  ]

  const currentMeta = ROUTE_TITLES.find((r) => r.match(pathname)) ?? ROUTE_TITLES[0]

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex-1 flex flex-col justify-between px-3 py-4 overflow-y-auto no-scrollbar space-y-6">
      <div className="space-y-6">
        {navGroups.map((group) => (
          <div key={group.heading}>
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/75 px-3 mb-2 block">
              {group.heading}
            </span>
            <nav aria-label={group.heading} className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href)

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl font-sans text-xs font-bold transition-all duration-200 ${
                      isActive
                        ? 'bg-foreground text-background shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-stone-500/10'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? 'text-background' : 'text-copper'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>

                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={`ml-2 font-mono text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          isActive
                            ? 'bg-red-500 text-white'
                            : 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-border/40 space-y-2.5">
        <Link
          href="/home"
          onClick={onNavigate}
          className="flex items-center justify-between px-3.5 py-2 rounded-xl font-sans text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-stone-500/10 transition-colors border border-border/30"
        >
          <span>Organizer Workspace</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-copper" />
        </Link>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-stone-500/5 border border-border/30">
          <div className="w-7 h-7 rounded-full bg-copper/15 text-copper flex items-center justify-center font-mono text-[11px] font-bold shrink-0">
            <ShieldCheck className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block font-mono text-[10px] font-bold text-foreground truncate" title={userEmail}>
              {userEmail}
            </span>
            <span className="block font-sans text-[10px] text-copper font-semibold">
              Platform Administrator
            </span>
          </div>
        </div>

        <form action={logout}>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 font-sans text-xs font-bold text-muted-foreground hover:text-foreground border border-border/40 hover:border-border hover:bg-stone-500/10 px-3.5 py-2 rounded-xl transition-all cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin console navigation"
        className="hidden lg:flex flex-col w-64 fixed inset-y-0 left-0 z-30 border-r border-border/40 bg-background/85 backdrop-blur-xl select-none"
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-border/40 shrink-0">
          <Link href="/admin" className="flex items-center gap-2.5" aria-label="Crenelle Admin Console">
            <Image
              src="/Brand Logos/CRENELLE WORDMARK W.png"
              alt="Crenelle"
              width={110}
              height={26}
              className="h-4.5 w-auto hidden dark:block object-contain"
              priority
            />
            <Image
              src="/Brand Logos/CRENELLE WORDMARK B.png"
              alt="Crenelle"
              width={110}
              height={26}
              className="h-4.5 w-auto block dark:hidden object-contain"
              priority
            />
            <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.16em] bg-copper/15 text-copper border border-copper/30 px-1.5 py-0.5 rounded">
              Console
            </span>
          </Link>
        </div>

        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex flex-col w-72 max-w-[85vw] bg-background border-r border-border h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-border/40 shrink-0">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-copper flex items-center gap-1.5">
                <ShieldCheck className="size-4" />
                Crenelle Admin
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="size-4" />
              </button>
            </div>
            {renderNavContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 h-16 border-b border-border/40 bg-background/90 backdrop-blur-md px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-border/50 text-foreground hover:bg-stone-500/10 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0">
              <p className="font-sans text-sm font-bold text-foreground truncate leading-tight">
                {currentMeta.title}
              </p>
              <p className="font-sans text-[11px] text-muted-foreground truncate hidden sm:block">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border/50 bg-card/50 hover:border-copper/40 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <Search className="size-3.5 text-copper" />
              <span className="hidden md:inline">Search events, users, refs…</span>
              <kbd className="hidden sm:inline-flex font-mono text-[10px] px-1.5 py-0.5 rounded bg-stone-500/10 border border-border/40 text-muted-foreground">
                ⌘K
              </kbd>
            </button>

            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Admin Mode
            </span>

            <ModeToggle />
          </div>
        </header>

        <main className="flex-1 px-4 md:px-8 py-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>

      <AdminCommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}
