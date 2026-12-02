import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { PreviewLandingClient } from './preview-landing-client'

export const metadata: Metadata = {
  title: 'Landing Preview — Portal & Pocket Masks',
  robots: { index: false, follow: false },
}

export default async function PreviewHomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return <PreviewLandingClient user={user} />
}
