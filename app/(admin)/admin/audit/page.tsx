import { requireAdmin } from '@/lib/admin'
import { AuditLogConsole } from '@/components/admin/audit-log-console'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Admin Audit Log | Crenelle Admin',
  robots: { index: false, follow: false },
}

export default async function AdminAuditPage() {
  await requireAdmin()

  return <AuditLogConsole />
}
