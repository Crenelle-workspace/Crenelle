'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { submitRegistration } from '@/app/actions/registrations'
import { EventHero } from '@/components/event-showcase/EventHero'
import { EventDescription } from '@/components/event-showcase/EventDescription'
import { EventAgendaTimeline } from '@/components/event-showcase/EventAgendaTimeline'
import { EventSpeakers } from '@/components/event-showcase/EventSpeakers'
import { EventFAQ } from '@/components/event-showcase/EventFAQ'
import { AddToCalendar } from '@/components/event-showcase/AddToCalendar'
import {
  Ticket,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Loader2,
  ArrowRight,
  CreditCard,
  AlertTriangle,
  Receipt,
  ArrowLeft,
  Lock,
  Tag,
  X,
  Calendar,
  MapPin,
  RefreshCw,
} from 'lucide-react'
import type { RegisterEventInfo } from '@/lib/register-event'
import { calculatePaymentBreakdown, formatKoboAsNGN } from '@/lib/paystack'
import { renderInlineContent } from '@/lib/render-inline'
import { formatEventTime } from '@/lib/date-time'
import type { CouponValidationResult } from '@/lib/types'

export default function RegistrationClient({ event }: { event: RegisterEventInfo }) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [waitlisted, setWaitlisted] = useState(false)
  const [autoApproved, setAutoApproved] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [selectedTierId, setSelectedTierId] = useState(event.tiers[0]?.id ?? '')
  const [redirectingToPaystack, setRedirectingToPaystack] = useState(false)
  const [isFormVisible, setIsFormVisible] = useState(false)
  // custom question answers keyed by question.id
  const [customAnswers, setCustomAnswers] = useState<Record<string, string | string[]>>(() => {
    const init: Record<string, string | string[]> = {}
    for (const q of event.registration_questions) {
      init[q.id] = q.type === 'checkbox' ? [] : ''
    }
    return init
  })
  const [previewDetails, setPreviewDetails] = useState<{
    fullName: string
    email: string
    phone: string
    tier: { id: string; name: string; price: number; currency: string }
    couponCode?: string
    discountKobo?: number
  } | null>(null)

  // Coupon state
  const [showCouponInput, setShowCouponInput] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string
    discount_type: 'percent' | 'flat'
    discount_value: number
    discount_kobo: number
    final_price_kobo: number
  } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [validatingCoupon, setValidatingCoupon] = useState(false)

  const rsvpFormRef = useRef<HTMLDivElement>(null)
  const isSubmitting = useRef(false)

  // Payment reference / failure param from Paystack redirect callback
  const paymentRef = searchParams.get('reference')
  const paymentStatusParam = searchParams.get('payment')

  const [verifyingPayment, setVerifyingPayment] = useState(false)
  const [verifyAttempt, setVerifyAttempt] = useState(0)
  const [verifiedPaymentStatus, setVerifiedPaymentStatus] = useState<
    'paid' | 'pending' | 'failed' | 'not_found' | 'timeout' | null
  >(null)
  const [verifiedPayerEmail, setVerifiedPayerEmail] = useState<string | null>(null)

  useEffect(() => {
    if (paymentStatusParam === 'failed' && !paymentRef) {
      setError('Your payment was not completed and you were not charged. Please try again below.')
    }
  }, [paymentStatusParam, paymentRef])

  useEffect(() => {
    if (!paymentRef) return

    let resolved = false
    setVerifyingPayment(true)
    setVerifiedPaymentStatus(null)

    const pollStatus = async () => {
      try {
        const res = await fetch(`/api/payments/status?reference=${encodeURIComponent(paymentRef)}`)
        if (!res.ok) throw new Error()
        const json = await res.json()
        if (
          json.status === 'paid' ||
          json.status === 'failed' ||
          json.status === 'not_found'
        ) {
          resolved = true
          if (typeof json.payer_email === 'string' && json.payer_email) {
            setVerifiedPayerEmail(json.payer_email)
          }
          setVerifiedPaymentStatus(json.status)
          setVerifyingPayment(false)
          clearInterval(pollInterval)
          clearTimeout(timeout)
        }
      } catch {
        // Retry next poll
      }
    }

    void pollStatus()
    const pollInterval = setInterval(pollStatus, 2500)

    const timeout = setTimeout(() => {
      if (!resolved) {
        clearInterval(pollInterval)
        setVerifyingPayment(false)
        setVerifiedPaymentStatus('timeout')
      }
    }, 30000)

    return () => {
      clearInterval(pollInterval)
      clearTimeout(timeout)
    }
  }, [paymentRef, verifyAttempt])

  useEffect(() => {
    const target = rsvpFormRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsFormVisible(entry.isIntersecting)
      },
      { threshold: 0 }
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  const scrollToRSVP = () => {
    rsvpFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleResetPaymentQuery = () => {
    setVerifiedPaymentStatus(null)
    setVerifyingPayment(false)
    setError(null)
    router.replace(pathname, { scroll: false })
  }

  const handleApplyCoupon = useCallback(
    async (codeToApply?: string, tierIdToUse?: string) => {
      const code = (codeToApply ?? couponInput).trim()
      const tierId = tierIdToUse ?? selectedTierId
      if (!code) return null
      setValidatingCoupon(true)
      setCouponError(null)

      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            event_id: event.id,
            tier_id: tierId,
          }),
        })

        const data: CouponValidationResult = await res.json()
        if (!data.valid) {
          setCouponError(data.reason || 'Invalid coupon code')
          setAppliedCoupon(null)
          return null
        }

        const applied = {
          code: data.code,
          discount_type: data.discount_type,
          discount_value: data.discount_value,
          discount_kobo: data.discount_kobo,
          final_price_kobo: data.final_price_kobo,
        }
        setAppliedCoupon(applied)
        setCouponError(null)
        return applied
      } catch {
        setCouponError('Failed to validate coupon. Please try again.')
        setAppliedCoupon(null)
        return null
      } finally {
        setValidatingCoupon(false)
      }
    },
    [couponInput, selectedTierId, event.id]
  )

  function handleRemoveCoupon() {
    setAppliedCoupon(null)
    setCouponInput('')
    setCouponError(null)
  }

  // Re-validate coupon if the attendee switches ticket tiers
  const appliedCode = appliedCoupon?.code
  useEffect(() => {
    if (appliedCode && selectedTierId) {
      void handleApplyCoupon(appliedCode, selectedTierId)
    }
  }, [selectedTierId, appliedCode, handleApplyCoupon])

  async function handleConfirmPaystackPayment() {
    if (!previewDetails || isSubmitting.current) return
    isSubmitting.current = true
    setRedirectingToPaystack(true)
    setError(null)

    try {
      const res = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: event.id,
          ticket_tier_id: previewDetails.tier.id,
          payer_email: previewDetails.email,
          payer_name: previewDetails.fullName,
          payer_phone: previewDetails.phone || undefined,
          coupon_code: previewDetails.couponCode || undefined,
          custom_answers: customAnswers,
        }),
      })

      const data = await res.json()
      if (!res.ok || data.error) {
        setError(data.error || 'Failed to initialize payment. Please try again.')
        setRedirectingToPaystack(false)
        isSubmitting.current = false
        return
      }

      // If coupon completely covered the ticket (100% off), complete registration directly
      if (data.free_registration) {
        const formData = new FormData()
        formData.set('full_name', previewDetails.fullName)
        formData.set('email', previewDetails.email)
        if (previewDetails.phone) formData.set('phone', previewDetails.phone)
        formData.set('ticket_tier_id', previewDetails.tier.id)
        if (previewDetails.couponCode) formData.set('coupon_code', previewDetails.couponCode)
        if (Object.keys(customAnswers).length > 0) {
          formData.set('custom_answers', JSON.stringify(customAnswers))
        }

        const result = await submitRegistration(event.id, formData)
        if (result.error) {
          setError(result.error)
          setRedirectingToPaystack(false)
          isSubmitting.current = false
          return
        }

        setSubmitted(true)
        setWaitlisted(Boolean(result.waitlisted))
        setAutoApproved(Boolean(result.autoApproved))
        setPreviewDetails(null)
        setRedirectingToPaystack(false)
        isSubmitting.current = false
        return
      }

      if (data.authorization_url) {
        window.location.href = data.authorization_url
        return
      }
    } catch {
      setError('An unexpected error occurred during payment initialization.')
      setRedirectingToPaystack(false)
      isSubmitting.current = false
    }
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (isSubmitting.current) return
    isSubmitting.current = true
    setSubmitting(true)
    setError(null)

    const formData = new FormData(e.currentTarget)
    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim()
    const trimmedPhone = phone.trim()

    formData.set('full_name', trimmedName)
    formData.set('email', trimmedEmail)
    if (trimmedPhone) formData.set('phone', trimmedPhone)

    const tierId = (formData.get('ticket_tier_id') as string) || selectedTierId

    // Client-side required question validation (server also validates)
    for (const q of event.registration_questions) {
      if (!q.required) continue
      const val = customAnswers[q.id]
      const isEmpty =
        val === undefined ||
        val === null ||
        (typeof val === 'string' && val.trim() === '') ||
        (Array.isArray(val) && val.length === 0)
      if (isEmpty) {
        setError(`Please answer the required question: "${q.label}"`)
        isSubmitting.current = false
        setSubmitting(false)
        scrollToRSVP()
        return
      }
    }

    // Serialize custom answers into formData
    if (event.registration_questions.length > 0) {
      formData.set('custom_answers', JSON.stringify(customAnswers))
    }

    const selectedTier = event.tiers?.find((t) => t.id === tierId)
    const isPaidTier = !isFull && (selectedTier ? selectedTier.price > 0 : false)

    // Auto-apply typed coupon code if user forgot to click "Apply"
    let effectiveCoupon = appliedCoupon
    if (isPaidTier && !effectiveCoupon && couponInput.trim()) {
      const validated = await handleApplyCoupon(couponInput.trim(), tierId)
      if (!validated) {
        setError('Please check your coupon code or clear it to continue.')
        isSubmitting.current = false
        setSubmitting(false)
        return
      }
      effectiveCoupon = validated
    }

    try {
      // 100% coupon discount on paid tier: route directly to free registration
      if (isPaidTier && effectiveCoupon && effectiveCoupon.final_price_kobo === 0) {
        formData.set('coupon_code', effectiveCoupon.code)
        const result = await submitRegistration(event.id, formData)
        if (result.error) {
          setError(result.error)
          scrollToRSVP()
          isSubmitting.current = false
          setSubmitting(false)
          return
        }

        setSubmitted(true)
        setWaitlisted(Boolean(result.waitlisted))
        setAutoApproved(Boolean(result.autoApproved))
        isSubmitting.current = false
        setSubmitting(false)
        return
      }

      if (isPaidTier && selectedTier) {
        // Open payment preview breakdown step
        setPreviewDetails({
          fullName: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          tier: selectedTier,
          couponCode: effectiveCoupon?.code,
          discountKobo: effectiveCoupon?.discount_kobo ?? 0,
        })
        isSubmitting.current = false
        setSubmitting(false)
        return
      } else {
        // Free ticket tier or waitlist
        const result = await submitRegistration(event.id, formData)
        if (result.error) {
          setError(result.error)
          scrollToRSVP()
          isSubmitting.current = false
          setSubmitting(false)
          return
        }

        if (result.waitlisted) {
          setWaitlisted(true)
        }
        if (result.autoApproved) {
          setAutoApproved(true)
        }
        setSubmitted(true)
      }
    } catch {
      setError('An unexpected error occurred. Please try again.')
      scrollToRSVP()
    } finally {
      isSubmitting.current = false
      setSubmitting(false)
    }
  }

  const formattedEventDate = (() => {
    try {
      return new Date(event.date).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return event.date
    }
  })()

  // Payment Verification Polling Screen
  if (verifyingPayment) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md border border-border bg-card p-10 text-center">
          <Loader2 size={32} strokeWidth={1.75} className="mx-auto mb-6 animate-spin text-copper" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-copper">
            Confirming payment
          </p>
          <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Verifying your payment ({paymentRef}). Please keep this page open for a moment.
          </p>
        </div>
      </div>
    )
  }

  // Payment Failed / Not Found / Timeout Recovery Screen
  if (
    verifiedPaymentStatus === 'failed' ||
    verifiedPaymentStatus === 'not_found' ||
    verifiedPaymentStatus === 'timeout'
  ) {
    const isTimeout = verifiedPaymentStatus === 'timeout'
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-md border border-border bg-card p-8 sm:p-10 text-center space-y-5">
          <AlertTriangle
            size={38}
            strokeWidth={1.5}
            className={`mx-auto ${isTimeout ? 'text-amber-500' : 'text-red-600 dark:text-red-400'}`}
          />
          <div>
            <p
              className={`font-mono text-[10px] uppercase tracking-[0.24em] ${
                isTimeout ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {isTimeout ? 'Still processing' : 'Payment not completed'}
            </p>
            <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-tight text-foreground">
              {isTimeout ? 'Taking a little longer' : 'Your payment was not completed'}
            </h1>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {isTimeout
                ? 'Bank transfers and USSD payments can take a minute to clear. Check again below, or check your email for your QR pass once your bank confirms.'
                : 'You were not charged for a failed or cancelled checkout. You can return to the event page and try again.'}
            </p>
          </div>

          {paymentRef && (
            <p className="border-t border-border pt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Ref&nbsp;·&nbsp;{paymentRef}
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            {isTimeout && (
              <button
                type="button"
                onClick={() => setVerifyAttempt((n) => n + 1)}
                className="w-full inline-flex items-center justify-center gap-2 bg-copper hover:bg-copper-dark text-white font-sans text-xs font-bold py-3 px-5 rounded-full transition-colors cursor-pointer"
              >
                <RefreshCw size={14} />
                Check Payment Status Again
              </button>
            )}
            <button
              type="button"
              onClick={handleResetPaymentQuery}
              className="w-full inline-flex items-center justify-center gap-2 bg-foreground text-background hover:bg-copper hover:text-white font-sans text-xs font-bold py-3 px-5 rounded-full transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              Return to Registration
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Payment Paid Confirmed Screen
  if (verifiedPaymentStatus === 'paid') {
    const sentToEmail = verifiedPayerEmail || email.trim()
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md border border-border bg-card p-8 sm:p-10 text-center space-y-5"
        >
          <CheckCircle2 size={40} strokeWidth={1.5} className="mx-auto text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-400">
              Payment confirmed
            </p>
            <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-tight text-foreground">
              You&apos;re going to {event.name}
            </h1>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Your ticket is confirmed and your QR entry pass has been sent
              {sentToEmail ? (
                <>
                  {' '}to <span className="font-semibold text-foreground break-all">{sentToEmail}</span>
                </>
              ) : (
                ' to your email'
              )}
              . Check your spam folder if you don&apos;t see it within a minute.
            </p>
          </div>

          <div className="border-y border-border/60 py-3.5 text-left space-y-1.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-2 text-foreground font-medium">
              <Calendar size={14} className="text-copper shrink-0" />
              <span>
                {formattedEventDate}
                {event.time ? ` · ${formatEventTime(event.time)}` : ''}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin size={14} className="text-copper shrink-0" />
              <span>{event.venue}</span>
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            <AddToCalendar
              eventName={event.name}
              startDate={event.date}
              startTime={event.time}
              venue={event.venue}
              description={event.description}
            />
            <button
              type="button"
              onClick={handleResetPaymentQuery}
              className="font-sans text-xs font-semibold text-muted-foreground hover:text-copper transition-colors cursor-pointer"
            >
              View event details
            </button>
          </div>

          {paymentRef && (
            <p className="border-t border-border pt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Ref&nbsp;·&nbsp;{paymentRef}
            </p>
          )}
        </motion.div>
      </div>
    )
  }

  // Free Tier Submission Success Screen
  if (submitted) {
    const submittedEmail = email.trim()
    const hasPhone = Boolean(phone.trim())
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md border border-border bg-card p-8 sm:p-10 text-center space-y-5"
        >
          {waitlisted ? (
            <>
              <Clock size={38} strokeWidth={1.5} className="mx-auto text-copper" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-copper">
                  Added to waitlist
                </p>
                <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-tight text-foreground">
                  You&apos;re on the list
                </h1>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
                  <span className="text-foreground">{event.name}</span> is at capacity. We&apos;ll notify{' '}
                  {submittedEmail ? (
                    <span className="font-semibold text-foreground break-all">{submittedEmail}</span>
                  ) : (
                    'you'
                  )}{' '}
                  the moment a spot opens up.
                </p>
              </div>
            </>
          ) : autoApproved ? (
            <>
              <CheckCircle2 size={40} strokeWidth={1.5} className="mx-auto text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-400">
                  Registration confirmed
                </p>
                <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-tight text-foreground">
                  You&apos;re going to {event.name}
                </h1>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
                  Your spot is confirmed. Your QR entry pass has been sent to{' '}
                  {submittedEmail ? (
                    <span className="font-semibold text-foreground break-all">{submittedEmail}</span>
                  ) : (
                    'your email'
                  )}
                  {hasPhone ? ' (and via WhatsApp)' : ''}. Check your spam folder if you don&apos;t see it soon.
                </p>
              </div>
            </>
          ) : (
            <>
              <Clock size={40} strokeWidth={1.5} className="mx-auto text-amber-500" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-amber-600 dark:text-amber-400">
                  Pending host approval
                </p>
                <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-tight text-foreground">
                  Application received
                </h1>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
                  Your registration for <span className="text-foreground">{event.name}</span> is awaiting host approval. Once approved, your QR pass will be sent to{' '}
                  {submittedEmail ? (
                    <span className="font-semibold text-foreground break-all">{submittedEmail}</span>
                  ) : (
                    'your email'
                  )}
                  {hasPhone ? ' and WhatsApp' : ''}.
                </p>
              </div>
            </>
          )}

          <div className="border-y border-border/60 py-3.5 text-left space-y-1.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-2 text-foreground font-medium">
              <Calendar size={14} className="text-copper shrink-0" />
              <span>
                {formattedEventDate}
                {event.time ? ` · ${formatEventTime(event.time)}` : ''}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin size={14} className="text-copper shrink-0" />
              <span>{event.venue}</span>
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            {!waitlisted && (
              <AddToCalendar
                eventName={event.name}
                startDate={event.date}
                startTime={event.time}
                venue={event.venue}
                description={event.description}
              />
            )}
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="font-sans text-xs font-semibold text-muted-foreground hover:text-copper transition-colors cursor-pointer"
            >
              Back to event page
            </button>
          </div>
        </motion.div>
      </div>
    )
  }

  const isEnded = event.status === 'ended'
  const isFull =
    event.max_registrations !== null &&
    event.registration_count >= event.max_registrations

  // ── Shared editorial form styles ──
  const labelClass =
    'mb-2 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground'
  const inputClass =
    'w-full border border-border bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/40 focus:border-copper focus:outline-none'
  const submitClass =
    'mt-1 flex w-full items-center justify-center gap-2 bg-foreground py-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-background transition-colors hover:bg-copper hover:text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer'

  // ── Custom question answer helpers ──
  function setTextAnswer(id: string, value: string) {
    setCustomAnswers((prev) => ({ ...prev, [id]: value }))
  }
  function setRadioAnswer(id: string, value: string) {
    setCustomAnswers((prev) => ({ ...prev, [id]: value }))
  }
  function toggleCheckboxAnswer(id: string, option: string, checked: boolean) {
    setCustomAnswers((prev) => {
      const current = (prev[id] as string[]) || []
      return {
        ...prev,
        [id]: checked ? [...current, option] : current.filter((o) => o !== option),
      }
    })
  }

  /** Renders custom questions — returns null if event has none (zero overhead). */
  function renderCustomQuestions() {
    if (!event.registration_questions || event.registration_questions.length === 0) return null
    return (
      <>
        {event.registration_questions
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((q) => (
            <div key={q.id}>
              <label htmlFor={q.type === 'text' ? `reg-q-${q.id}` : undefined} className={labelClass}>
                {renderInlineContent(q.label)}
                {q.required && <span className="ml-1 text-copper">*</span>}
              </label>

              {q.type === 'text' && (
                <input
                  id={`reg-q-${q.id}`}
                  type="text"
                  value={(customAnswers[q.id] as string) || ''}
                  onChange={(e) => setTextAnswer(q.id, e.target.value)}
                  placeholder="Your answer…"
                  className={inputClass}
                />
              )}

              {q.type === 'radio' && (
                <fieldset className="mt-0.5 space-y-2">
                  {(q.options ?? []).map((opt) => (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors ${
                        customAnswers[q.id] === opt
                          ? 'border-copper bg-copper/5 text-foreground'
                          : 'border-border text-muted-foreground hover:border-border/70 hover:text-foreground'
                      }`}
                    >
                      <span
                        className={`h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${
                          customAnswers[q.id] === opt
                            ? 'border-copper'
                            : 'border-border'
                        }`}
                      >
                        {customAnswers[q.id] === opt && (
                          <span className="h-2 w-2 rounded-full bg-copper" />
                        )}
                      </span>
                      <input
                        type="radio"
                        name={`q_${q.id}`}
                        value={opt}
                        checked={customAnswers[q.id] === opt}
                        onChange={() => setRadioAnswer(q.id, opt)}
                        className="sr-only"
                      />
                      {opt}
                    </label>
                  ))}
                </fieldset>
              )}

              {q.type === 'checkbox' && (
                <fieldset className="mt-0.5 space-y-2">
                  {(q.options ?? []).map((opt) => {
                    const isChecked = ((customAnswers[q.id] as string[]) || []).includes(opt)
                    return (
                      <label
                        key={opt}
                        className={`flex cursor-pointer items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors ${
                          isChecked
                            ? 'border-copper bg-copper/5 text-foreground'
                            : 'border-border text-muted-foreground hover:border-border/70 hover:text-foreground'
                        }`}
                      >
                        <span
                          className={`h-4 w-4 shrink-0 rounded border-2 flex items-center justify-center ${
                            isChecked ? 'border-copper bg-copper' : 'border-border'
                          }`}
                        >
                          {isChecked && (
                            <svg className="h-2.5 w-2.5 text-white" viewBox="0 0 10 10" fill="none">
                              <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </span>
                        <input
                          type="checkbox"
                          value={opt}
                          checked={isChecked}
                          onChange={(e) => toggleCheckboxAnswer(q.id, opt, e.target.checked)}
                          className="sr-only"
                        />
                        {opt}
                      </label>
                    )
                  })}
                </fieldset>
              )}
            </div>
          ))}
      </>
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-copper selection:text-black">
      {/* Official Crenelle Header Bar */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Image
              src="/Brand Logos/CRENELLE WORDMARK B.png"
              alt="Crenelle Logo"
              width={150}
              height={34}
              className="h-5 w-auto object-contain block dark:hidden"
              priority
            />
            <Image
              src="/Brand Logos/CRENELLE WORDMARK W.png"
              alt="Crenelle Logo"
              width={150}
              height={34}
              className="h-5 w-auto object-contain hidden dark:block"
              priority
            />
            <span className="hidden items-center gap-1.5 border-l border-border pl-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:inline-flex">
              <ShieldCheck size={13} strokeWidth={1.75} className="text-emerald-600 dark:text-emerald-400" />
              Verified event
            </span>
          </div>

          {!isEnded && (
            <button
              onClick={scrollToRSVP}
              className="group inline-flex items-center gap-2 bg-foreground px-5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-background transition-colors hover:bg-copper hover:text-white cursor-pointer"
            >
              <span>Register</span>
              <ArrowRight
                size={13}
                strokeWidth={2}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Showcase Layout */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 lg:py-12 pb-24 sm:pb-12">
        {/* Hero Showcase Header */}
        <EventHero
          name={event.name}
          date={event.date}
          time={event.time}
          timezone={event.timezone}
          venue={event.venue}
          bannerUrl={event.banner_url}
          locationUrl={event.location_url}
          description={event.description}
        />

        {/* Split Grid: Details Showcase (Left) + Registration Widget (Right) */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Column (Showcase Sections) */}
          <div className="space-y-10 lg:col-span-7 xl:col-span-8">
            {(() => {
              let n = 0
              const idx = () => String(++n).padStart(2, '0')
              const hasDescription = !!event.description
              const hasAgenda = !!(event.agenda && event.agenda.length > 0)
              const hasSpeakers = !!(event.speakers && event.speakers.length > 0)
              const hasFAQs = !!(event.faqs && event.faqs.length > 0)
              return (
                <>
                  {hasDescription && <EventDescription description={event.description} index={idx()} />}
                  {hasAgenda && <EventAgendaTimeline agenda={event.agenda} index={idx()} />}
                  {hasSpeakers && <EventSpeakers speakers={event.speakers} index={idx()} />}
                  {hasFAQs && <EventFAQ faqs={event.faqs} index={idx()} />}
                </>
              )
            })()}
          </div>

          {/* Right Column (High-Visibility Sticky RSVP Card) */}
          <div ref={rsvpFormRef} className="sticky top-20 scroll-mt-24 lg:col-span-5 xl:col-span-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="border border-border bg-card p-6 sm:p-8"
            >
              <div className="mb-6 border-b border-border pb-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-copper">
                  Registration
                </p>
                <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground">
                  {isEnded ? 'Registration Closed' : 'Reserve your place'}
                </h2>
              </div>

              {isEnded ? (
                <div className="flex items-start gap-3 border border-border bg-secondary/30 p-4">
                  <Clock size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-muted-foreground" />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      This event has ended
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Registrations and ticket sales are no longer open for this event.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Capacity */}
                  {event.max_registrations && (
                    <div className="mb-6">
                      <div className="mb-2 flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                        <span>Spots filled</span>
                        <span>
                          <span className="text-foreground">
                            {Math.min(event.registration_count, event.max_registrations)}
                          </span>
                          {' / '}
                          {event.max_registrations}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden bg-secondary">
                        <div
                          className="h-full bg-copper transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              100,
                              (event.registration_count / event.max_registrations) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="mb-5 flex items-start gap-2.5 border border-red-500/40 bg-red-500/10 p-3 text-xs leading-relaxed text-red-700 dark:text-red-300"
                    >
                      <AlertTriangle size={16} strokeWidth={1.75} className="mt-px shrink-0 text-red-600 dark:text-red-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Registration / Waitlist Form or Payment Preview */}
                  {previewDetails ? (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-5"
                    >
                      <div className="flex items-center justify-between border-b border-border pb-3">
                        <div className="flex items-center gap-2">
                          <Receipt size={18} strokeWidth={1.5} className="text-copper" />
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground">
                            Order Summary
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewDetails(null)}
                          disabled={redirectingToPaystack}
                          className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-copper transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <ArrowLeft size={12} />
                          Edit Details
                        </button>
                      </div>

                      {/* Attendee & Ticket Info Summary */}
                      <div className="space-y-1.5 rounded-lg border border-border/60 bg-secondary/20 p-3.5 font-mono text-xs">
                        <div className="flex justify-between gap-3 text-muted-foreground">
                          <span>Attendee</span>
                          <span className="font-semibold text-foreground text-right">{previewDetails.fullName}</span>
                        </div>
                        <div className="flex justify-between gap-3 text-muted-foreground">
                          <span>Email</span>
                          <span className="truncate max-w-50 text-foreground">{previewDetails.email}</span>
                        </div>
                        {previewDetails.phone && (
                          <div className="flex justify-between gap-3 text-muted-foreground">
                            <span>Phone</span>
                            <span className="text-foreground">{previewDetails.phone}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-3 text-muted-foreground border-t border-border/40 pt-1.5 mt-1.5">
                          <span>Ticket</span>
                          <span className="font-semibold text-copper">{previewDetails.tier.name}</span>
                        </div>
                      </div>

                      {/* Breakdown Table */}
                      {(() => {
                        const discountKobo = previewDetails.discountKobo ?? 0
                        const breakdown = calculatePaymentBreakdown(
                          previewDetails.tier.price,
                          event.platform_fee_percent ?? 3,
                          discountKobo,
                          {
                            platformFeeCapKobo: event.platform_fee_cap_kobo,
                            feeBearer: event.fee_bearer,
                          }
                        )
                        return (
                          <div className="space-y-2 border border-border/80 bg-background p-4 rounded-xl shadow-inner">
                            <div className="flex justify-between font-mono text-xs py-1">
                              <span className="text-muted-foreground">Ticket Price</span>
                              <span className="font-medium text-foreground">
                                {formatKoboAsNGN(breakdown.ticketFeeKobo)}
                              </span>
                            </div>

                            {discountKobo > 0 && (
                              <div className="flex justify-between font-mono text-xs py-1 border-t border-border/30 text-emerald-600 dark:text-emerald-400">
                                <span className="flex items-center gap-1.5 font-sans">
                                  <Tag size={12} />
                                  <span>Discount {previewDetails.couponCode ? `(${previewDetails.couponCode})` : ''}</span>
                                </span>
                                <span className="font-mono font-bold">
                                  -{formatKoboAsNGN(discountKobo)}
                                </span>
                              </div>
                            )}

                            <div className="flex justify-between font-mono text-xs py-1 border-t border-border/30">
                              <span className="text-muted-foreground">
                                Processing Fee
                              </span>
                              <span className="font-mono text-muted-foreground">
                                {breakdown.crenelleChargeKobo === 0
                                  ? 'Included'
                                  : formatKoboAsNGN(breakdown.crenelleChargeKobo)}
                              </span>
                            </div>

                            <div className="flex justify-between items-center font-mono text-sm font-semibold py-2.5 px-3 border-t border-copper/30 bg-copper/5 rounded-lg mt-2 text-foreground">
                              <span className="uppercase tracking-wider text-[11px] text-copper">Total Due</span>
                              <span className="text-copper text-base font-bold">
                                {formatKoboAsNGN(breakdown.totalAmountKobo)}
                              </span>
                            </div>
                          </div>
                        )
                      })()}

                      <div className="flex items-center gap-2 py-1 px-2 text-[11px] font-sans text-muted-foreground">
                        <Lock size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          {(previewDetails.discountKobo && previewDetails.tier.price <= previewDetails.discountKobo)
                            ? '100% discount applied — instant confirmation upon submission'
                            : 'Secure checkout via Paystack — Card, Bank Transfer, or USSD'}
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={handleConfirmPaystackPayment}
                          disabled={redirectingToPaystack}
                          className={submitClass}
                        >
                          {redirectingToPaystack ? (
                            <>
                              <Loader2 size={15} className="animate-spin" /> Redirecting…
                            </>
                          ) : (previewDetails.discountKobo && previewDetails.tier.price <= previewDetails.discountKobo) ? (
                            <>
                              <span>Complete Registration</span>
                              <ArrowRight size={15} strokeWidth={2} />
                            </>
                          ) : (
                            <>
                              <span>Proceed to Payment</span>
                              <ArrowRight size={15} strokeWidth={2} />
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewDetails(null)}
                          disabled={redirectingToPaystack}
                          className="w-full py-2.5 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          Back to form
                        </button>
                      </div>
                    </motion.div>
                  ) : isFull ? (
                    <div>
                      <div className="mb-6 flex items-start gap-3 border border-border bg-secondary/30 p-4">
                        <Clock size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-copper" />
                        <div>
                          <h3 className="text-sm font-semibold text-foreground">
                            This event is at capacity
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            Join the waitlist and we&apos;ll notify you if a spot opens.
                          </p>
                        </div>
                      </div>

                      <form onSubmit={handleFormSubmit} className="space-y-5">
                        <div>
                          <label htmlFor="waitlist-full-name" className={labelClass}>Full name</label>
                          <input
                            id="waitlist-full-name"
                            name="full_name"
                            required
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Alex Morgan"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label htmlFor="waitlist-email" className={labelClass}>Email address</label>
                          <input
                            id="waitlist-email"
                            name="email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="alex@example.com"
                            className={inputClass}
                          />
                        </div>
                        {renderCustomQuestions()}
                        <button type="submit" disabled={submitting} className={submitClass}>
                          {submitting ? 'Joining…' : 'Join the waitlist'}
                          {!submitting && <ArrowRight size={15} strokeWidth={2} />}
                        </button>
                        <p className="mt-2.5 text-center font-sans text-[11px] leading-relaxed text-muted-foreground/80">
                          By registering, you agree to our{' '}
                          <Link
                            href="/privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-copper font-medium hover:underline underline-offset-2"
                          >
                            Privacy Policy
                          </Link>
                          .
                        </p>
                      </form>
                    </div>
                  ) : (
                    <form onSubmit={handleFormSubmit} className="space-y-5">
                      <div>
                        <label htmlFor="reg-full-name" className={labelClass}>Full name</label>
                        <input
                          id="reg-full-name"
                          name="full_name"
                          required
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Alex Morgan"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="reg-email" className={labelClass}>Email address</label>
                        <input
                          id="reg-email"
                          name="email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="alex@example.com"
                          className={inputClass}
                        />
                        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          Your QR entry pass will be sent here.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="reg-phone" className={labelClass}>
                          Phone <span className="text-muted-foreground/60">· optional (for WhatsApp pass)</span>
                        </label>
                        <input
                          id="reg-phone"
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+234…"
                          className={inputClass}
                        />
                      </div>

                      {renderCustomQuestions()}

                      {event.tiers && event.tiers.length > 0 && (
                        <div>
                          <label htmlFor="reg-ticket-tier" className={labelClass}>Ticket</label>
                          <select
                            id="reg-ticket-tier"
                            name="ticket_tier_id"
                            value={selectedTierId}
                            onChange={(e) => setSelectedTierId(e.target.value)}
                            required
                            className={`${inputClass} cursor-pointer`}
                          >
                            {event.tiers.map((t) => (
                              <option key={t.id} value={t.id} className="bg-card text-foreground">
                                {t.name}{' '}
                                {t.price === 0
                                  ? '(Free)'
                                  : `— ₦${Math.ceil(t.price / 100).toLocaleString('en-NG')}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Coupon Code for paid tiers */}
                      {(() => {
                        const selectedTier = event.tiers?.find((t) => t.id === selectedTierId)
                        const isPaidTier = selectedTier ? selectedTier.price > 0 : false
                        if (!isPaidTier) return null

                        if (appliedCoupon) {
                          return (
                            <div className="flex items-center justify-between p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                              <div className="flex items-center gap-2">
                                <Tag size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="font-mono text-xs font-bold text-foreground tracking-wider">
                                  {appliedCoupon.code}
                                </span>
                                <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                                  (-{appliedCoupon.discount_type === 'percent'
                                    ? `${appliedCoupon.discount_value / 100}%`
                                    : `₦${Math.ceil(appliedCoupon.discount_value / 100).toLocaleString('en-NG')}`})
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={handleRemoveCoupon}
                                className="text-xs text-muted-foreground hover:text-foreground font-mono cursor-pointer px-1.5 py-0.5"
                              >
                                Remove
                              </button>
                            </div>
                          )
                        }

                        if (!showCouponInput) {
                          return (
                            <div>
                              <button
                                type="button"
                                onClick={() => setShowCouponInput(true)}
                                className="flex items-center gap-1.5 text-xs text-copper hover:text-copper/80 font-medium transition-colors cursor-pointer"
                              >
                                <Tag size={13} />
                                <span>Have a coupon code?</span>
                              </button>
                            </div>
                          )
                        }

                        return (
                          <div className="space-y-1.5">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={couponInput}
                                onChange={(e) => {
                                  setCouponInput(e.target.value.replace(/\s+/g, '').toUpperCase())
                                  setCouponError(null)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault()
                                    void handleApplyCoupon()
                                  }
                                }}
                                placeholder="COUPON CODE"
                                aria-label="Coupon code"
                                className={`${inputClass} uppercase font-mono tracking-wider text-xs py-2`}
                              />
                              <button
                                type="button"
                                onClick={() => void handleApplyCoupon()}
                                disabled={validatingCoupon || !couponInput.trim()}
                                className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground font-mono text-xs font-semibold rounded-md transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                              >
                                {validatingCoupon ? <Loader2 size={13} className="animate-spin" /> : 'Apply'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowCouponInput(false)
                                  setCouponInput('')
                                  setCouponError(null)
                                }}
                                aria-label="Close coupon input"
                                className="px-2.5 py-2 border border-border text-muted-foreground hover:text-foreground rounded-md transition-colors cursor-pointer shrink-0"
                              >
                                <X size={13} />
                              </button>
                            </div>
                            {couponError && (
                              <p className="text-xs text-red-600 dark:text-red-400 font-mono">
                                {couponError}
                              </p>
                            )}
                          </div>
                        )
                      })()}

                      {(() => {
                        const selectedTier = event.tiers?.find((t) => t.id === selectedTierId)
                        const isPaidTier = selectedTier ? selectedTier.price > 0 : false
                        const finalPrice = appliedCoupon
                          ? appliedCoupon.final_price_kobo
                          : (selectedTier?.price ?? 0)
                        const breakdown = isPaidTier && finalPrice > 0
                          ? calculatePaymentBreakdown(
                              selectedTier!.price,
                              event.platform_fee_percent ?? 3,
                              appliedCoupon?.discount_kobo ?? 0,
                              {
                                platformFeeCapKobo: event.platform_fee_cap_kobo,
                                feeBearer: event.fee_bearer,
                              }
                            )
                          : null
                        const isProcessing = submitting || redirectingToPaystack

                        return (
                          <div className="pt-1">
                            {isPaidTier && finalPrice > 0 && (
                              <div className="mb-4 flex items-start gap-2.5 border-l-2 border-copper/50 bg-secondary/30 py-2.5 pl-3 pr-2 text-[11px] leading-relaxed text-muted-foreground">
                                <CreditCard size={15} strokeWidth={1.5} className="mt-px shrink-0 text-copper" />
                                <span>
                                  Secure checkout via Paystack — Card, Bank Transfer, or USSD.
                                  {breakdown && breakdown.crenelleChargeKobo > 0
                                    ? ` Total with processing fee: ${formatKoboAsNGN(breakdown.totalAmountKobo)}.`
                                    : ''}
                                </span>
                              </div>
                            )}

                            {isPaidTier && finalPrice === 0 && (
                              <div className="mb-4 flex items-start gap-2.5 border-l-2 border-emerald-500 bg-emerald-500/10 py-2.5 pl-3 pr-2 text-[11px] leading-relaxed text-emerald-600 dark:text-emerald-400 font-medium">
                                <CheckCircle2 size={15} strokeWidth={1.5} className="mt-px shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span>
                                  100% discount applied — free registration, no payment required.
                                </span>
                              </div>
                            )}

                            <button type="submit" disabled={isProcessing} className={submitClass}>
                              {redirectingToPaystack
                                ? 'Redirecting…'
                                : submitting
                                ? 'Submitting…'
                                : isPaidTier && finalPrice > 0 && breakdown
                                ? `Review & Pay ${formatKoboAsNGN(breakdown.totalAmountKobo)}`
                                : isPaidTier && finalPrice === 0
                                ? event.auto_approve_registrations
                                  ? 'Confirm registration (Free)'
                                  : 'Submit application (Free)'
                                : event.auto_approve_registrations
                                ? 'Confirm registration'
                                : 'Submit application'}
                              {!isProcessing && <ArrowRight size={15} strokeWidth={2} />}
                            </button>
                            <p className="mt-3 text-center font-sans text-[11px] leading-relaxed text-muted-foreground/80">
                              By registering, you agree to our{' '}
                              <Link
                                href="/privacy"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-copper font-medium hover:underline underline-offset-2"
                              >
                                Privacy Policy
                              </Link>
                              .
                            </p>
                          </div>
                        )
                      })()}
                    </form>
                  )}
                </>
              )}
            </motion.div>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Floating RSVP Bar */}
      {!isEnded && (
        <div
          className={`fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/90 p-3 backdrop-blur-xl transition-all duration-300 sm:hidden ${
            isFormVisible ? 'translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          <button
            onClick={scrollToRSVP}
            className="flex w-full items-center justify-center gap-2 bg-foreground py-3.5 rounded-full font-sans text-sm font-bold text-background transition-colors active:bg-copper active:text-white shadow-lg cursor-pointer"
          >
            <Ticket size={16} strokeWidth={1.75} />
            <span>Register for Event</span>
            <ArrowRight size={14} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  )
}
