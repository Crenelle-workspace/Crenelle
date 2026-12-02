'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [hasSession, setHasSession] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const requirements = [
    { label: '8+ characters', test: (pw: string) => pw.length >= 8 },
    { label: 'Uppercase letter', test: (pw: string) => /[A-Z]/.test(pw) },
    { label: 'Lowercase letter', test: (pw: string) => /[a-z]/.test(pw) },
    { label: 'Number', test: (pw: string) => /[0-9]/.test(pw) },
    { label: 'Special character', test: (pw: string) => /[^A-Za-z0-9]/.test(pw) },
  ]

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      setHasSession(Boolean(data.user))
      setCheckingSession(false)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    setError(null)

    const failed = requirements.find((r) => !r.test(password))
    if (failed) {
      setError(`Password requirement not met: ${failed.label.toLowerCase()}.`)
      return
    }
    if (password !== confirm) {
      setError('Your passwords do not match. Please re-enter them.')
      return
    }

    setLoading(true)
    const supabase = createClient()
    const { error: updateErr } = await supabase.auth.updateUser({ password })
    if (updateErr) {
      setError(updateErr.message)
      setLoading(false)
      return
    }

    toast.success('Password updated! Taking you to your workspace.')
    router.push('/home')
    router.refresh()
  }

  return (
    <div className="w-full bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl p-8 sm:p-10 shadow-2xl relative">
      <div className="mb-8 text-left">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-copper bg-copper/10 border border-copper/20 px-2.5 py-1 rounded-full inline-block mb-3">
          Account Recovery
        </span>
        <h1 className="font-sans text-3xl font-black text-foreground tracking-tight">
          Choose a new password
        </h1>
        <p className="font-sans text-xs text-muted-foreground mt-1.5 leading-relaxed">
          Enter a new password below to finish securing your account.
        </p>
      </div>

      {checkingSession ? (
        <div className="py-10 flex items-center justify-center">
          <div className="size-6 rounded-full border-2 border-copper border-t-transparent animate-spin" />
        </div>
      ) : !hasSession ? (
        <div className="space-y-5">
          <div className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 rounded-r-xl font-sans text-xs text-red-600 dark:text-red-400 font-medium leading-relaxed">
            This password reset link is invalid or has expired. Please request a new one.
          </div>
          <Link
            href="/forgot-password"
            className="w-full inline-flex items-center justify-center gap-2 bg-copper hover:bg-copper-dark text-white font-sans text-xs font-bold px-6 py-3.5 rounded-full transition-all"
          >
            Request New Reset Link →
          </Link>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 font-sans text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 rounded-r-xl font-sans text-xs text-red-600 dark:text-red-400 font-medium leading-relaxed"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-password" className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/80">
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full bg-background/80 dark:bg-stone-900/50 border border-border/50 text-foreground font-sans text-sm pl-4 pr-11 py-2.5 placeholder:text-muted-foreground/50 focus:outline-none focus:border-copper focus:ring-2 focus:ring-copper/20 transition-all rounded-xl shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>

            {password && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 bg-stone-100/80 dark:bg-stone-900/60 p-3.5 border border-border/40 rounded-xl">
                {requirements.map((req) => {
                  const isMet = req.test(password)
                  return (
                    <div
                      key={req.label}
                      className={cn(
                        'flex items-center gap-2 font-sans text-xs font-medium transition-colors',
                        isMet ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
                      )}
                    >
                      <div
                        className={cn(
                          'size-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                          isMet
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'border-border/60 bg-stone-500/10 text-muted-foreground/60'
                        )}
                      >
                        {isMet && <Check className="size-2.5" strokeWidth={3} />}
                      </div>
                      {req.label}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-new-password" className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/80">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="confirm-new-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full bg-background/80 dark:bg-stone-900/50 border border-border/50 text-foreground font-sans text-sm pl-4 pr-11 py-2.5 placeholder:text-muted-foreground/50 focus:outline-none focus:border-copper focus:ring-2 focus:ring-copper/20 transition-all rounded-xl shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
              >
                {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full bg-copper hover:bg-copper-dark text-white font-sans text-xs font-bold px-6 py-3.5 rounded-full transition-all duration-300 shadow-md shadow-copper/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? 'Updating password...' : 'Save New Password →'}
          </button>
        </form>
      )}
    </div>
  )
}
