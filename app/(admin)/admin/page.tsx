import { fetchAdminStats } from '@/lib/supabase/admin-stats'
import { requireAdmin } from '@/lib/admin'
import { AdminStatsGrid } from './admin-stats-grid'

export const metadata = {
  title: 'Admin Command Center | Crenelle',
  description: 'Internal platform command center and operational controls.',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  await requireAdmin()
  const initialStats = await fetchAdminStats()

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border/50">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-copper mb-2">
            Internal Operations
          </p>
          <h1
            className="font-display font-semibold text-foreground leading-[0.95] tracking-tight"
            style={{ fontSize: 'clamp(28px, 4vw, 44px)' }}
          >
            Platform Command Center
          </h1>
          <p className="font-sans text-xs text-muted-foreground mt-2">
            Live telemetry, operational action queues, reconciliation triggers, and audit visibility.
          </p>
        </div>
      </div>

      <AdminStatsGrid initialStats={initialStats} />
    </div>
  )
}
