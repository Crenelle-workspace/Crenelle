import { redirect } from 'next/navigation'
import { Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import type { SenderProfile } from '@/lib/types'
import {
  deleteSenderProfile,
  setDefaultSenderProfile,
} from '@/app/actions/sender-profiles'
import { ProfileForm } from './profile-form'
import { ProfileActions } from './profile-actions'
import { EmptyState } from '@/components/empty-state'

export const metadata = {
  title: 'Email Senders',
}

export default async function SenderProfilesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profiles } = await supabase
    .from('sender_profiles')
    .select('*')
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true })

  const list = (profiles ?? []) as SenderProfile[]

  return (
    <div className="max-w-2xl">
      {/* ── Page header ── */}
      <div className="mb-10 pb-8 border-b border-border">
        <h1
          className="font-display font-semibold text-foreground leading-[0.95] tracking-tight mb-2"
          style={{ fontSize: 'clamp(28px, 4vw, 44px)' }}
        >
          Email senders
        </h1>
        <p className="font-sans text-sm text-muted-foreground">
          Set the brand name guests see on event emails and choose which inbox receives their replies.
        </p>
      </div>

      {/* ── How it works callout ── */}
      <div className="mb-8 p-5 rounded-2xl border border-border bg-card">
        <p className="font-sans text-xs font-bold text-copper mb-2">How it works</p>
        <p className="font-sans text-xs text-muted-foreground leading-relaxed">
          Emails are delivered reliably from Crenelle&apos;s verified sending address, with{' '}
          <span className="text-foreground font-semibold">your brand name</span> shown as the sender.
          When a guest hits Reply, it goes straight to the reply email you choose here.
        </p>
        <div className="mt-3 p-3.5 rounded-xl bg-muted/50 font-sans text-xs text-muted-foreground space-y-1">
          <div>
            Shown as: <span className="text-foreground font-medium">Acme Foundation via Crenelle</span>
          </div>
          <div>
            Guest replies go to: <span className="text-foreground font-medium">events@acmefoundation.org</span>
          </div>
        </div>
      </div>

      {/* ── Profile list ── */}
      {list.length > 0 && (
        <div className="mb-8 flex flex-col divide-y divide-border border border-border rounded-2xl overflow-hidden" role="list">
          {list.map((profile) => (
            <ProfileActions
              key={profile.id}
              profile={profile}
              deleteAction={deleteSenderProfile}
              setDefaultAction={setDefaultSenderProfile}
            />
          ))}
        </div>
      )}

      {/* ── Empty state ── */}
      {list.length === 0 && (
        <EmptyState
          icon={<Mail className="h-10 w-10" />}
          title="No Email Senders Yet"
          subtitle="Create an email sender below so guests see your brand name and can reply directly to your inbox"
          className="mb-8"
        />
      )}

      {/* ── Create new profile ── */}
      <div className="border border-border bg-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          <div className="w-1 h-4 bg-copper shrink-0" aria-hidden="true" />
          <h2 className="font-sans text-xs font-semibold text-foreground">
            Add email sender
          </h2>
        </div>
        <div className="px-6 py-6">
          <ProfileForm isFirstProfile={list.length === 0} />
        </div>
      </div>
    </div>
  )
}
