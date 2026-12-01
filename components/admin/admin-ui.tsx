'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function formatKoboMoney(kobo: number | null | undefined, currency: string = 'NGN'): string {
  const safe = Number(kobo ?? 0)
  const major = Math.round(safe / 100)
  return `${currency === 'USD' ? '$' : '₦'}${major.toLocaleString('en-US')}`
}

export function formatAdminDate(iso: string | null | undefined, withTime: boolean = true): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  if (!withTime) {
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function statusPillClasses(status: string): string {
  const normalized = status.toLowerCase()
  if (
    normalized === 'live' ||
    normalized === 'paid' ||
    normalized === 'matched' ||
    normalized === 'verified' ||
    normalized === 'active' ||
    normalized === 'confirmed' ||
    normalized === 'delivered' ||
    normalized === 'success'
  ) {
    return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35'
  }
  if (
    normalized === 'disputed' ||
    normalized === 'failed' ||
    normalized === 'banned' ||
    normalized === 'suspended' ||
    normalized === 'discrepancy' ||
    normalized === 'critical' ||
    normalized === 'ended' ||
    normalized === 'bounced' ||
    normalized === 'complained' ||
    normalized === 'invalid' ||
    normalized === 'high'
  ) {
    return 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35'
  }
  if (
    normalized === 'pending' ||
    normalized === 'published' ||
    normalized === 'custom' ||
    normalized === 'medium' ||
    normalized === 'refunded'
  ) {
    return 'bg-copper/15 text-copper border-copper/35'
  }
  return 'bg-stone-500/10 text-muted-foreground border-border/50'
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (nextPage: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize && page === 1) return null

  return (
    <div className="flex items-center justify-between pt-4 border-t border-border/40 text-xs">
      <span className="font-mono text-[11px] text-muted-foreground">
        Showing {(page - 1) * pageSize + 1}–{Math.min(total, page * pageSize)} of {total}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="size-3.5" />
          Prev
        </Button>
        <span className="font-mono text-[11px] text-foreground px-2">
          {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}
