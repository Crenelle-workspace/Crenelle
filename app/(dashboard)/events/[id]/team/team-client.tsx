'use client'

import { useState, useEffect, useCallback, useTransition, useRef } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { UserPlus, Trash2, Users, Shield, Eye, Star, Loader2, ChevronDown, Info } from 'lucide-react'
import { getTeamMembers, inviteTeamMember, removeTeamMember, updateTeamMemberRole } from '@/app/actions/team'
import { fieldCls, labelCls } from '@/lib/form-styles'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SectionHeader } from '@/components/section-header'
import { EmptyState } from '@/components/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import type { EventMember, MemberRole } from '@/lib/types'

const roleConfig: Record<MemberRole, { label: string; description: string; icon: React.ReactNode; cls: string }> = {
  viewer: {
    label: 'Viewer',
    description: 'View-only access to event details, guest list, registrations, and check-ins.',
    icon: <Eye className="h-4 w-4" />,
    cls: 'bg-foreground/8 text-foreground/70 border-foreground/20',
  },
  scanner_manager: {
    label: 'Scanner Manager',
    description: 'All Viewer permissions, plus they can create and manage door scanner links for ushers.',
    icon: <Shield className="h-4 w-4" />,
    cls: 'bg-signal/10 text-signal border-signal/30',
  },
  co_organiser: {
    label: 'Co-Organiser',
    description: 'Can manage guests, approve registrations, send passes, and manage scanner links. Cannot delete the event.',
    icon: <Star className="h-4 w-4" />,
    cls: 'bg-copper/10 text-copper border-copper/30',
  },
}

export default function TeamPage() {
  const { id: eventId } = useParams<{ id: string }>()
  const [members, setMembers] = useState<EventMember[]>([])
  const [inviteOpen, setInviteOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<EventMember | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<MemberRole>('viewer')
  const [isPending, startTransition] = useTransition()
  const [isRemoving, startRemoveTransition] = useTransition()
  const [updatingRoleMemberId, setUpdatingRoleMemberId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const isInviting = useRef(false)

  const loadMembers = useCallback(async () => {
    try {
      const result = await getTeamMembers(eventId)
      if (result.error) {
        // If this errors, the user is not the owner — access denied
        return
      }
      setMembers(result.members)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadMembers()
  }, [eventId, loadMembers])

  function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || isPending || isInviting.current) return
    isInviting.current = true

    startTransition(async () => {
      try {
        const result = await inviteTeamMember(eventId, email.trim(), role)
        if (result?.error) {
          toast.error(result.error)
        } else {
          toast.success(`Team member added (${email})`)
          setEmail('')
          setRole('viewer')
          setInviteOpen(false)
          await loadMembers()
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to invite team member')
      } finally {
        isInviting.current = false
      }
    })
  }

  function handleRoleChange(member: EventMember, newRole: MemberRole) {
    if (updatingRoleMemberId) return
    setUpdatingRoleMemberId(member.id)
    startTransition(async () => {
      try {
        const result = await updateTeamMemberRole(member.id, eventId, newRole)
        if (result?.error) toast.error(result.error)
        else { toast.success('Role updated'); await loadMembers() }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to update role')
      } finally {
        setUpdatingRoleMemberId(null)
      }
    })
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 border-b-2 border-foreground/10 pb-6">
        <SectionHeader
          eyebrow="Collaborators"
          title="Team Members"
          subtitle={loading ? "Loading team members..." : `${members.length} team member${members.length !== 1 ? 's' : ''} with access to this event`}
        />

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button variant="copper" className="gap-2 h-10 px-5 text-xs font-bold shrink-0 rounded-full">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Invite Team Member
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-background border border-border max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-semibold text-foreground">
                Invite Team Member
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleInvite} className="flex flex-col gap-5 mt-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="invite-email" className={labelCls}>Email address *</label>
                <input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="teammate@example.com"
                  required
                  className={fieldCls}
                />
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  They must already have a Crenelle account.
                </p>
              </div>

              {/* Role selector */}
              <div className="flex flex-col gap-2">
                <span className={labelCls}>Permission Level *</span>
                <div className="flex flex-col gap-2">
                  {(Object.keys(roleConfig) as MemberRole[]).map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`flex items-start gap-3 p-3 border-2 rounded-xl text-left transition-all cursor-pointer ${
                        role === r
                          ? 'border-copper bg-copper/10'
                          : 'border-border/50 hover:border-border'
                      }`}
                    >
                      <span className={`mt-0.5 ${role === r ? 'text-copper' : 'text-foreground/50'}`}>
                        {roleConfig[r].icon}
                      </span>
                      <div>
                        <p className="font-sans text-sm font-semibold text-foreground">{roleConfig[r].label}</p>
                        <p className="font-sans text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                          {roleConfig[r].description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                variant="copper"
                disabled={isPending || !email.trim()}
                className="w-full h-11 text-xs font-bold uppercase rounded-full gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Adding member...
                  </>
                ) : (
                  'Add Team Member →'
                )}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Door usher vs Team distinction callout */}
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-border/40 bg-card/50 px-4 py-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 text-copper shrink-0 mt-0.5" aria-hidden="true" />
        <p className="font-sans leading-relaxed">
          Only invite people who need access to this event dashboard. If you just need gate ushers to scan tickets on event day without signing in, create a link under{' '}
          <Link href={`/events/${eventId}/scanner-links`} className="text-copper font-semibold hover:underline">
            Scanner Links
          </Link>
          .
        </p>
      </div>

      {/* Permissions info panel */}
      <div className="mb-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(Object.keys(roleConfig) as MemberRole[]).map(r => (
          <div key={r} className={`flex items-start gap-3 p-4 border rounded-2xl ${roleConfig[r].cls}`}>
            <span className="mt-0.5 shrink-0">{roleConfig[r].icon}</span>
            <div>
              <p className="font-sans text-xs font-bold mb-1">{roleConfig[r].label}</p>
              <p className="font-sans text-[11px] leading-relaxed opacity-85">{roleConfig[r].description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Members list */}
      {loading ? (
        <div className="flex flex-col gap-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-card border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              {/* Avatar circle placeholder */}
              <div className="h-10 w-10 shrink-0 rounded-full bg-foreground/5 border border-foreground/10" />
              {/* Details placeholder */}
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-2.5 w-24" />
              </div>
              {/* Role selector placeholder */}
              <div className="flex items-center gap-2 shrink-0">
                <Skeleton className="h-8 w-28 rounded-full" />
                <Skeleton className="h-8 w-8 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title="No team members yet"
          subtitle="Invite a co-organiser or colleague to help manage this event"
          action={
            <Button
              variant="copper"
              onClick={() => setInviteOpen(true)}
              className="gap-2 h-10 px-5 text-xs font-bold shrink-0 rounded-full"
            >
              <UserPlus className="h-4 w-4" />
              Invite Team Member
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {members.map(member => {
            const rc = roleConfig[member.role]
            return (
              <div
                key={member.id}
                className="bg-card border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-copper/30 transition-colors"
              >
                {/* Avatar initials */}
                <div className="h-10 w-10 shrink-0 rounded-full bg-foreground/8 border border-foreground/15 flex items-center justify-center">
                  <span className="font-display text-sm font-semibold text-foreground/70 uppercase">
                    {(member.member_name ?? member.member_email ?? '?').slice(0, 2)}
                  </span>
                </div>

                {/* Identity */}
                <div className="flex-1 min-w-0">
                  <p className="font-sans text-sm font-semibold text-foreground truncate">
                    {member.member_name ?? 'Unnamed'}
                  </p>
                  <p className="font-sans text-[11px] text-muted-foreground truncate">
                    {member.member_email}
                  </p>
                  <p className="font-sans text-[10px] text-muted-foreground/60 mt-0.5">
                    Added {new Date(member.created_at).toLocaleDateString('en-GB', {
                      day: 'numeric', month: 'short', year: 'numeric'
                    })}
                  </p>
                </div>

                {/* Role selector */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="relative inline-flex items-center">
                    <select
                      value={member.role}
                      onChange={e => handleRoleChange(member, e.target.value as MemberRole)}
                      disabled={updatingRoleMemberId === member.id}
                      aria-label={`Change role for ${member.member_email}`}
                      className={`font-sans text-xs font-semibold pl-3 pr-8 py-1.5 border border-border/40 rounded-full appearance-none cursor-pointer bg-background disabled:opacity-50 ${rc.cls}`}
                    >
                      {(Object.keys(roleConfig) as MemberRole[]).map(r => (
                        <option key={r} value={r}>{roleConfig[r].label}</option>
                      ))}
                    </select>
                    <ChevronDown className="h-3.5 w-3.5 pointer-events-none absolute right-2.5 text-foreground/60" aria-hidden="true" />
                  </div>

                  {/* Remove */}
                  <button
                    onClick={() => setRemoveTarget(member)}
                    aria-label={`Remove ${member.member_email} from team`}
                    className="inline-flex items-center justify-center h-8 w-8 border border-red-500/20 text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-full transition-all cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Remove confirmation */}
      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={open => !open && setRemoveTarget(null)}
        title="Remove Team Member"
        description="Confirm access removal"
        subject={removeTarget?.member_email}
        subjectLabel="Team Member"
        body="This person will immediately lose access to this event. You can re-invite them at any time."
        confirmLabel="Remove Access"
        isPending={isRemoving}
        onConfirm={() => {
          if (!removeTarget) return
          startRemoveTransition(async () => {
            const result = await removeTeamMember(removeTarget.id, eventId)
            if (result?.error) toast.error(result.error)
            else { toast.success('Team member removed'); loadMembers(); setRemoveTarget(null) }
          })
        }}
      />
    </div>
  )
}
