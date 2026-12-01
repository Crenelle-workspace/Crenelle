import { Suspense } from 'react'
import { requireAdmin } from '@/lib/admin'
import { EventsConsole } from '@/components/admin/events-console'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Events Control | Crenelle Admin',
  robots: { index: false, follow: false },
}

export default async function AdminEventsPage() {
  await requireAdmin()

  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading events control console…
        </div>
      }
    >
      <EventsConsole />
    </Suspense>
  )
}
