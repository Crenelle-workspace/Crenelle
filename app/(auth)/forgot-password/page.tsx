'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { requestPasswordReset } from '@/app/actions/auth'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function handleSubmit(formData: FormData) {
    if (loading) return
    setLoading(true)
    setError(null)

    const result = await requestPasswordReset(formData)
    if (result?.error) {
      setError(result.error)
      setLoading(false)
      return
    }

    setSent(true)
    setLoading(false)
  }

  return (
    <div className="w-full bg-card/40 backdrop-blur-xl border border-border/40 rounded-3xl p-8 sm:p-10 shadow-2xl relative">
      <div className="mb-8 text-left">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-copper bg-copper/10 border border-copper/20 px-2.5 py-1 rounded-full inline-block mb-3">
          Account Recovery
        </span>
        <h1 className="font-sans text-3xl font-black text-foreground tracking-tight">
          Reset your password
        </h1>
        <p className="font-sans text-xs text-muted-foreground mt-1.5 leading-relaxed">
          Enter the email you used to sign up and we&apos;ll send you a link to set a new password.
        </p>
      </div>

      {sent ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 flex items-start gap-3">
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-sans text-sm font-bold text-foreground">
                Check your inbox
              </p>
              <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                If an account exists for <span className="font-semibold text-foreground">{email}</span>, we&apos;ve sent a password reset link. Check your spam folder if you don&apos;t see it within a minute.
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="w-full inline-flex items-center justify-center gap-2 bg-foreground text-background hover:bg-copper hover:text-white font-sans text-xs font-bold px-6 py-3.5 rounded-full transition-all duration-300"
          >
            <ArrowLeft className="size-3.5" />
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form action={handleSubmit} className="flex flex-col gap-4" noValidate>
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
            <label htmlFor="reset-email" className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/80">
              Email address
            </label>
            <div className="relative">
              <Mail className="size-4 text-muted-foreground/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-background/80 dark:bg-stone-900/50 border border-border/50 text-foreground font-sans text-sm pl-10 pr-4 py-2.5 placeholder:text-muted-foreground/50 focus:outline-none focus:border-copper focus:ring-2 focus:ring-copper/20 transition-all rounded-xl shadow-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full bg-foreground text-background hover:bg-copper hover:text-white font-sans text-xs font-bold px-6 py-3.5 rounded-full transition-all duration-300 shadow-md disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? 'Sending link...' : 'Send Reset Link →'}
          </button>

          <Link
            href="/login"
            className="mt-2 inline-flex items-center justify-center gap-2 font-sans text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Back to Sign In
          </Link>
        </form>
      )}
    </div>
  )
}
