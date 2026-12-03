import { Suspense } from 'react'
import { requireAdmin } from '@/lib/admin'
import { UsersConsole } from '@/components/admin/users-console'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Users & Organizers | Crenelle Admin',
  robots: { index: false, follow: false },
}

export default async function AdminUsersPage() {
  await requireAdmin()

  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading users console…
        </div>
      }
    >
      <UsersConsole />
    </Suspense>
  )
}
