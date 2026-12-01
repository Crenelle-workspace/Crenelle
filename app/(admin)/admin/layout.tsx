import { requireAdmin } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { AdminConsoleShell } from '@/components/admin/admin-console-shell'

export const dynamic = 'force-dynamic'

/**
 * Admin console layout — completely separate from the organizer (dashboard) group.
 * Enforces requireAdmin() and passes live operational alert counts to the shell.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await requireAdmin()
  const admin = createAdminClient()

  const [disputesRes, discrepanciesRes, failedWebhooksRes, criticalErrorsRes] =
    await Promise.all([
      admin.from('payments').select('*', { count: 'exact', head: true }).eq('status', 'disputed'),
      admin.from('settlements').select('*', { count: 'exact', head: true }).eq('status', 'DISCREPANCY'),
      admin
        .from('webhook_events')
        .select('*', { count: 'exact', head: true })
        .or('signature_valid.eq.false,processing_error.not.is.null'),
      admin.from('scan_errors').select('*', { count: 'exact', head: true }).eq('severity', 'critical'),
    ])

  const badges = {
    paymentsAlerts: (disputesRes.count ?? 0) + (discrepanciesRes.count ?? 0),
    operationsAlerts: (failedWebhooksRes.count ?? 0) + (criticalErrorsRes.count ?? 0),
  }

  return (
    <AdminConsoleShell userEmail={user.email ?? ''} badges={badges}>
      {children}
    </AdminConsoleShell>
  )
}
