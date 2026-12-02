"use client"

import { useState, useTransition, useId } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { fieldCls, labelCls, hintCls } from '@/lib/form-styles'
import { createSenderProfile, updateSenderProfile } from '@/app/actions/sender-profiles'
import type { SenderProfile } from '@/lib/types'

interface ProfileFormProps {
  /** If provided, form is in edit mode; otherwise create mode. */
  profile?: SenderProfile
  isFirstProfile?: boolean
  onDone?: () => void
}

export function ProfileForm({ profile, isFirstProfile = false, onDone }: ProfileFormProps) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const isEdit = !!profile

  async function handleSubmit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = isEdit
        ? await updateSenderProfile(profile.id, formData)
        : await createSenderProfile(formData)

      if (result?.error) {
        setError(result.error)
      } else {
        toast.success('Email sender saved')
        onDone?.()
      }
    })
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-5">
      {error && (
        <div role="alert" className="border border-red-500/40 bg-red-500/10 px-4 py-3 rounded-xl font-sans text-xs text-red-600 dark:text-red-400 font-medium">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={`${isEdit ? 'edit' : 'new'}-display-name`} className={labelCls}>
          Brand or sender name *
        </label>
        <input
          id={`${isEdit ? 'edit' : 'new'}-display-name`}
          name="display_name"
          required
          defaultValue={profile?.display_name ?? ''}
          placeholder="e.g. Acme Foundation, Lagos Design Week"
          className={fieldCls}
        />
        <p className={hintCls}>Shown as the sender name in your guests&apos; email inbox</p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${isEdit ? 'edit' : 'new'}-reply-to`} className={labelCls}>
          Reply-to email *
        </label>
        <input
          id={`${isEdit ? 'edit' : 'new'}-reply-to`}
          name="reply_to"
          type="email"
          required
          defaultValue={profile?.reply_to ?? ''}
          placeholder="e.g. events@acmefoundation.org"
          className={fieldCls}
        />
        <p className={hintCls}>Guest replies go straight to this inbox</p>
      </div>

      {/* Hidden field — toggled by the checkbox below */}
      <DefaultToggle defaultChecked={profile ? profile.is_default : isFirstProfile} />

      <div className="flex gap-3 pt-2 border-t border-border">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 bg-copper hover:bg-copper-dark text-white font-sans text-xs font-bold px-6 py-3 rounded-full transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          {isEdit ? 'Save changes' : 'Save email sender'}
        </button>

        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="font-sans text-xs font-semibold text-foreground/70 hover:text-foreground px-4 py-3 border border-border rounded-full hover:border-foreground/30 transition-all cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

// ── Default toggle ──────────────────────────────────────────────

function DefaultToggle({ defaultChecked }: { defaultChecked: boolean }) {
  const [checked, setChecked] = useState(defaultChecked)
  const toggleId = useId()

  return (
    <div className="flex items-start gap-3">
      {/* Hidden field carries the actual value */}
      <input type="hidden" name="is_default" value={checked ? 'true' : 'false'} />

      <button
        type="button"
        role="checkbox"
        id={toggleId}
        aria-checked={checked}
        onClick={() => setChecked((v) => !v)}
        className={[
          'mt-0.5 w-4 h-4 shrink-0 border rounded transition-colors cursor-pointer',
          checked
            ? 'bg-copper border-copper'
            : 'bg-transparent border-border hover:border-foreground/40',
        ].join(' ')}
        aria-label="Set as default email sender"
      >
        {checked && (
          <svg viewBox="0 0 12 12" fill="none" className="w-full h-full p-0.5" aria-hidden="true">
            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-white" />
          </svg>
        )}
      </button>

      <div>
        <label
          htmlFor={toggleId}
          className="font-sans text-xs font-semibold text-foreground cursor-pointer"
        >
          Set as default
        </label>
        <p className={hintCls}>
          Used automatically for events without a specific sender selected
        </p>
      </div>
    </div>
  )
}
