import { requireAdmin } from '@/lib/admin'
import { SettingsConsole } from '@/components/admin/settings-console'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Platform Settings | Crenelle Admin',
  robots: { index: false, follow: false },
}

export default async function AdminSettingsPage() {
  await requireAdmin()

  return <SettingsConsole />
}
