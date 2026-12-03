'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  LayoutDashboard,
  TrendingUp,
  Users,
  Calendar,
  CreditCard,
  Activity,
  History,
  Settings,
  ArrowRight,
  Loader2,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { formatKoboMoney, statusPillClasses } from './admin-ui'

interface SearchResults {
  events: Array<{
    id: string
    name: string
    status: string
    date: string
    venue: string
    registration_slug: string | null
  }>
  users: Array<{
    id: string
    email: string
    fullName: string | null
    bannedUntil: string | null
  }>
  payments: Array<{
    id: string
    paystack_reference: string
    payer_email: string
    amount_kobo: number
    currency: string
    status: string
    kind: 'ticket' | 'capacity'
  }>
}

const QUICK_ROUTES = [
  { label: 'Command Center', href: '/admin', icon: LayoutDashboard },
  { label: 'Revenue & Tax Analytics', href: '/admin/revenue', icon: TrendingUp },
  { label: 'Users & Organizers', href: '/admin/users', icon: Users },
  { label: 'Events Control', href: '/admin/events', icon: Calendar },
  { label: 'Payments, Disputes & Settlements', href: '/admin/payments', icon: CreditCard },
  { label: 'Webhooks, Errors & System Health', href: '/admin/operations', icon: Activity },
  { label: 'Admin Audit Log', href: '/admin/audit', icon: History },
  { label: 'Platform Settings', href: '/admin/settings', icon: Settings },
]

export function AdminCommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<SearchResults>({
    events: [],
    users: [],
    payments: [],
  })

  // Listen for Cmd+K / Ctrl+K globally
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setResults({ events: [], users: [], payments: [] })
      return
    }
  }, [open])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults({ events: [], users: [], payments: [] })
      setLoading(false)
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (res.ok) {
          const data: SearchResults = await res.json()
          setResults(data)
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          console.error('[AdminCommandPalette] search error:', err)
        }
      } finally {
        setLoading(false)
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const navigate = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  const hasSearch = query.trim().length >= 2
  const hasAnyResults =
    results.events.length > 0 || results.users.length > 0 || results.payments.length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden border border-border/60 bg-card/95 backdrop-blur-xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Admin Console Search</DialogTitle>
          <DialogDescription>
            Search across events, organizers, payment references, or jump to a console section.
          </DialogDescription>
        </DialogHeader>

        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border/40">
          <Search className="size-4 text-copper shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, organizer emails, Paystack references (min 2 chars)..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {loading && <Loader2 className="size-4 animate-spin text-copper shrink-0" />}
          <kbd className="hidden sm:inline-flex font-mono text-[10px] px-1.5 py-0.5 rounded border border-border/50 text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {!hasSearch ? (
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 mb-2">
                Console Navigation
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {QUICK_ROUTES.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-foreground hover:bg-copper/10 hover:text-copper transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="size-4 text-copper" />
                        <span>{item.label}</span>
                      </span>
                      <ArrowRight className="size-3.5 opacity-50" />
                    </button>
                  )
                })}
              </div>
            </div>
          ) : !loading && !hasAnyResults ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No matching events, accounts, or payment references found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="space-y-4">
              {results.events.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 mb-1.5">
                    Events ({results.events.length})
                  </p>
                  <div className="space-y-1">
                    {results.events.map((evt) => (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => navigate(`/admin/events?eventId=${evt.id}`)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-copper/10 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">{evt.name}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {evt.venue} · {evt.date}
                          </p>
                        </div>
                        <span
                          className={`ml-2 font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border shrink-0 ${statusPillClasses(evt.status)}`}
                        >
                          {evt.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.users.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 mb-1.5">
                    Users & Organizers ({results.users.length})
                  </p>
                  <div className="space-y-1">
                    {results.users.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => navigate(`/admin/users?userId=${u.id}`)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-copper/10 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">{u.email}</p>
                          <p className="text-[11px] text-muted-foreground truncate font-mono">
                            {u.fullName ? `${u.fullName} · ` : ''}
                            {u.id}
                          </p>
                        </div>
                        <ArrowRight className="size-3.5 text-muted-foreground shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.payments.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 mb-1.5">
                    Payments & Capacity Purchases ({results.payments.length})
                  </p>
                  <div className="space-y-1">
                    {results.payments.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          navigate(
                            `/admin/payments?tab=${p.kind === 'capacity' ? 'capacity' : 'transactions'}&q=${encodeURIComponent(p.paystack_reference)}`
                          )
                        }
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-copper/10 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-semibold text-foreground truncate">
                            {p.paystack_reference}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {p.payer_email} · {formatKoboMoney(p.amount_kobo, p.currency)}
                          </p>
                        </div>
                        <span
                          className={`ml-2 font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border shrink-0 ${statusPillClasses(p.status)}`}
                        >
                          {p.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
