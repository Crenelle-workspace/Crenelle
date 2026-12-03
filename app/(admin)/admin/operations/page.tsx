import { Suspense } from 'react'
import { requireAdmin } from '@/lib/admin'
import { OperationsConsole } from '@/components/admin/operations-console'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Webhooks, Errors & Health | Crenelle Admin',
  robots: { index: false, follow: false },
}

export default async function AdminOperationsPage() {
  await requireAdmin()

  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading operations console…
        </div>
      }
    >
      <OperationsConsole />
    </Suspense>
  )
}
