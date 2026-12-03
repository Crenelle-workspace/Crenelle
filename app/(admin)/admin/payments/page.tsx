import { Suspense } from 'react'
import { requireAdmin } from '@/lib/admin'
import { PaymentsConsole } from '@/components/admin/payments-console'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Payments & Settlements | Crenelle Admin',
  robots: { index: false, follow: false },
}

export default async function AdminPaymentsPage() {
  await requireAdmin()

  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading payments console…
        </div>
      }
    >
      <PaymentsConsole />
    </Suspense>
  )
}
