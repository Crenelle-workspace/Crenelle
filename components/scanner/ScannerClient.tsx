'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Search, X, Users, Camera, AlertTriangle, CheckCircle2 } from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────────────────

type ScanResult =
  | {
      status: 'success'
      guestName: string
      partySize: number
      enteredCount: number
      admittedNow: number
      seatInfo: string | null
      tier?: string | null
    }
  | {
      status: 'duplicate'
      guestName: string
      partySize: number
      seatInfo: string | null
      enteredAt: string
    }
  | { status: 'error'; message: string }

type PendingSelection = {
  invitationId: string
  guestName: string
  partySize: number
  remaining: number
  seatInfo: string | null
}

type SearchResult = {
  guestId: string
  guestName: string
  phone: string | null
  invitationId: string
  partySize: number
  seatInfo: string | null
  invitationStatus?: string | null
}

type Counter = {
  gateLabel: string
  gateTotal: number
  eventTotal: number
  totalSeats: number
}

// ── Audio helpers (Web Audio API — no network, no assets) ─────────────────────

function playTone(type: 'admit' | 'deny' | 'warning') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()

    const configs: Record<
      string,
      Array<{ freq: number; start: number; duration: number; gain: number }>
    > = {
      admit: [
        { freq: 784, start: 0, duration: 0.12, gain: 0.35 },
        { freq: 1047, start: 0.1, duration: 0.18, gain: 0.3 },
      ],
      deny: [{ freq: 220, start: 0, duration: 0.25, gain: 0.45 }],
      warning: [
        { freq: 523, start: 0, duration: 0.1, gain: 0.3 },
        { freq: 523, start: 0.12, duration: 0.1, gain: 0.3 },
      ],
    }

    for (const { freq, start, duration, gain } of configs[type]) {
      const osc = ctx.createOscillator()
      const gainNode = ctx.createGain()
      osc.connect(gainNode)
      gainNode.connect(ctx.destination)
      osc.type = type === 'deny' ? 'sawtooth' : 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
      gainNode.gain.setValueAtTime(gain, ctx.currentTime + start)
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration)
      osc.start(ctx.currentTime + start)
      osc.stop(ctx.currentTime + start + duration)
    }

    setTimeout(() => ctx.close(), 800)
  } catch {
    // AudioContext not available — silent fail
  }
}

function formatCameraError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '')
  const lower = msg.toLowerCase()
  if (lower.includes('notallowed') || lower.includes('permission') || lower.includes('denied')) {
    return 'Camera access was blocked. Allow camera permission in your browser settings, or open this link in Safari / Chrome.'
  }
  if (lower.includes('notfound') || lower.includes('no camera') || lower.includes('requested device not found')) {
    return 'No camera was found on this device. You can still check guests in using Name Search.'
  }
  return 'Could not start the camera here. If you opened this inside WhatsApp or Instagram, open the link in Safari or Chrome — or use Name Search below.'
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ScannerClient({
  token,
  gate,
  eventName,
}: {
  token: string
  gate: string
  eventName: string
  eventDate: string
  eventVenue: string
  eventId?: string
}) {
  const [scanning, setScanning] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null)
  const [selectedCount, setSelectedCount] = useState(1)
  const [processing, setProcessing] = useState(false)

  // Manual search state
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const [counter, setCounter] = useState<Counter | null>(null)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scannerRef = useRef<any>(null)
  const lastScannedRef = useRef<string>('')
  const resultTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // ── Counter polling ─────────────────────────────────────────────────────────

  const fetchCounter = useCallback(async () => {
    try {
      const res = await fetch('/api/scan/counter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (res.ok) {
        const data = await res.json()
        setCounter(data)
      }
    } catch {
      /* silent */
    }
  }, [token])

  useEffect(() => {
    fetchCounter()
    const interval = setInterval(fetchCounter, 15_000)
    return () => clearInterval(interval)
  }, [fetchCounter])

  // ── Reset / Dismiss Result ──────────────────────────────────────────────────

  const dismissResult = useCallback(() => {
    clearTimeout(resultTimeoutRef.current)
    setResult(null)
    lastScannedRef.current = ''
    if (scannerRef.current) {
      try {
        scannerRef.current.resume()
      } catch {
        // ignore
      }
    }
  }, [])

  const autoReset = useCallback(() => {
    clearTimeout(resultTimeoutRef.current)
    resultTimeoutRef.current = setTimeout(() => {
      dismissResult()
    }, 3500)
  }, [dismissResult])

  // ── QR scanning ────────────────────────────────────────────────────────────

  async function processScan(invitationId: string) {
    if (invitationId === lastScannedRef.current) return
    lastScannedRef.current = invitationId
    setTimeout(() => {
      if (lastScannedRef.current === invitationId) lastScannedRef.current = ''
    }, 3000)

    if (scannerRef.current) {
      try {
        await scannerRef.current.pause(true)
      } catch (err) {
        console.error(err)
      }
    }

    setProcessing(true)
    setResult(null)

    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId, scannerToken: token, checkOnly: true }),
      })

      const data = await res.json()

      if (res.status === 409 && data.alreadyEntered) {
        setSearchOpen(false)
        playTone('warning')
        setResult({
          status: 'duplicate',
          guestName: data.guest?.name ?? 'Guest',
          partySize: data.partySize,
          seatInfo: data.seatInfo,
          enteredAt: data.enteredAt,
        })
        autoReset()
      } else if (res.ok) {
        if (data.partySize > 1 && data.remaining > 1) {
          setSearchOpen(false)
          setPendingSelection({
            invitationId,
            guestName: data.guest?.name ?? 'Guest',
            partySize: data.partySize,
            remaining: data.remaining,
            seatInfo: data.seatInfo,
          })
          setSelectedCount(data.remaining)
        } else {
          await confirmAdmission(invitationId, 1, data.seatInfo ?? null)
        }
      } else {
        setSearchOpen(false)
        playTone('deny')
        setResult({
          status: 'error',
          message: data.error ?? 'Invalid QR code. Check guest name in Search.',
        })
        autoReset()
      }
    } catch {
      setSearchOpen(false)
      playTone('deny')
      setResult({
        status: 'error',
        message: 'Could not reach server. Check internet connection and try again.',
      })
      autoReset()
    }

    setProcessing(false)
  }

  async function confirmAdmission(
    invitationId: string,
    count: number,
    fallbackSeatInfo: string | null = null
  ) {
    setProcessing(true)
    setPendingSelection(null)
    setSearchOpen(false)
    setSearchQuery('')
    setSearchResults([])

    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId, scannerToken: token, count }),
      })

      const data = await res.json()

      if (res.ok) {
        playTone('admit')
        setResult({
          status: 'success',
          guestName: data.guest?.name ?? 'Guest',
          partySize: data.partySize,
          enteredCount: data.enteredCount,
          admittedNow: data.admittedNow,
          seatInfo: data.seatInfo ?? fallbackSeatInfo,
          tier: data.tier ?? null,
        })
        fetchCounter()
      } else {
        playTone('deny')
        setResult({
          status: 'error',
          message: data.error ?? 'Could not admit guest. Please try again.',
        })
      }
    } catch {
      playTone('deny')
      setResult({
        status: 'error',
        message: 'Connection lost. Check internet connection and try again.',
      })
    }

    setProcessing(false)
    autoReset()
  }

  function cancelPendingSelection() {
    setPendingSelection(null)
    dismissResult()
  }

  const processScanRef = useRef(processScan)
  useEffect(() => {
    processScanRef.current = processScan
  })

  const startScanner = useCallback(async () => {
    if (scannerRef.current) return
    setCameraError(null)
    const { Html5Qrcode } = await import('html5-qrcode')
    const scanner = new Html5Qrcode('qr-reader')

    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => processScanRef.current(decodedText.trim()),
        () => {}
      )
      scannerRef.current = scanner
      setScanning(true)
      setCameraError(null)
    } catch (err) {
      console.error('Scanner start error:', err)
      setScanning(false)
      setCameraError(formatCameraError(err))
    }
  }, [])

  useEffect(() => {
    void startScanner()

    return () => {
      clearTimeout(resultTimeoutRef.current)
      if (scannerRef.current) {
        try {
          scannerRef.current.stop()
        } catch {
          // ignore
        }
      }
    }
  }, [startScanner])

  // ── Manual name/email search ────────────────────────────────────────────────

  function handleSearchInput(q: string) {
    setSearchQuery(q)
    setSearchError(null)
    clearTimeout(searchDebounce.current)
    if (q.trim().length < 2) {
      setSearchResults([])
      return
    }
    searchDebounce.current = setTimeout(async () => {
      setSearchLoading(true)
      setSearchError(null)
      try {
        const res = await fetch('/api/scan/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, q }),
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok) {
          setSearchResults(data.results ?? [])
        } else {
          setSearchError(data.error || 'Search failed. Please try again.')
          setSearchResults([])
        }
      } catch {
        setSearchError('No internet connection. Check your network and try again.')
        setSearchResults([])
      }
      setSearchLoading(false)
    }, 300)
  }

  function openSearch() {
    setSearchOpen(true)
    setSearchError(null)
    if (scannerRef.current) {
      try {
        scannerRef.current.pause(true)
      } catch {
        // ignore
      }
    }
  }

  function closeSearch() {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchResults([])
    setSearchError(null)
    clearTimeout(searchDebounce.current)
    if (scannerRef.current) {
      try {
        scannerRef.current.resume()
      } catch {
        // ignore
      }
    }
  }

  const capacityPct =
    counter && counter.totalSeats > 0
      ? Math.min(100, Math.round((counter.eventTotal / counter.totalSeats) * 100))
      : 0

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 flex flex-col bg-stone-950 text-stone-100 overflow-hidden select-none">
      {/* ── Top Bar (Permanent dark surface — explicit light text per UI Invariants) ── */}
      <header className="p-4 pt-6 sm:pt-8 shrink-0 border-b border-white/10 bg-stone-950/90 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.18em] leading-none text-white uppercase truncate mb-1">
              CRENELLE
            </h1>
            <p className="font-mono text-xs text-stone-300 uppercase tracking-wider truncate">
              {eventName} · {gate}
            </p>
          </div>

          {/* Live usher counter */}
          {counter !== null && (
            <div className="shrink-0 text-right">
              <p className="font-mono text-2xl font-black text-copper leading-none tabular-nums">
                {counter.eventTotal}
                {counter.totalSeats > 0 && (
                  <span className="text-stone-400 text-sm font-normal">/{counter.totalSeats}</span>
                )}
              </p>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-300 mt-1">
                This Gate: {counter.gateTotal}
              </p>
              {counter.totalSeats > 0 && (
                <div className="w-20 h-1 bg-stone-800 rounded-full mt-1.5 ml-auto overflow-hidden">
                  <div
                    className="h-full bg-copper rounded-full transition-all duration-700"
                    style={{ width: `${capacityPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Manual search trigger */}
        <button
          type="button"
          onClick={openSearch}
          className="mt-3 w-full flex items-center gap-2.5 px-4 py-2.5 bg-stone-900/80 border border-white/15 text-stone-200 font-sans text-xs font-semibold rounded-xl hover:border-copper/60 hover:text-white transition-all duration-300 cursor-pointer"
          aria-label="Search guest by name or email"
        >
          <Search className="h-4 w-4 text-copper shrink-0" aria-hidden="true" />
          <span>Search guest by name or email...</span>
        </button>
      </header>

      {/* ── Camera Viewport ──────────────────────────────────────── */}
      <main className="flex-1 relative flex items-center justify-center bg-stone-950 p-4">
        <div className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-3xl overflow-hidden shadow-2xl border border-white/15">
          {/* Copper Corner Brackets */}
          <div className="absolute top-2 left-2 w-6 h-6 border-t-[3px] border-l-[3px] border-copper rounded-tl-xl z-20 pointer-events-none" />
          <div className="absolute top-2 right-2 w-6 h-6 border-t-[3px] border-r-[3px] border-copper rounded-tr-xl z-20 pointer-events-none" />
          <div className="absolute bottom-2 left-2 w-6 h-6 border-b-[3px] border-l-[3px] border-copper rounded-bl-xl z-20 pointer-events-none" />
          <div className="absolute bottom-2 right-2 w-6 h-6 border-b-[3px] border-r-[3px] border-copper rounded-br-xl z-20 pointer-events-none" />

          {/* QR Reader Surface */}
          <div id="qr-reader" className="w-full h-full overflow-hidden" />

          {!scanning && !processing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950/90 backdrop-blur-md z-10 p-5 text-center gap-3">
              {cameraError ? (
                <>
                  <AlertTriangle className="h-7 w-7 text-amber-400 shrink-0" />
                  <p className="font-sans text-xs text-stone-200 leading-relaxed">
                    {cameraError}
                  </p>
                  <div className="flex flex-col gap-2 w-full mt-1">
                    <Button
                      variant="copper"
                      onClick={startScanner}
                      className="rounded-full font-bold text-xs px-5 py-2.5 w-full"
                    >
                      Try Camera Again
                    </Button>
                    <button
                      type="button"
                      onClick={openSearch}
                      className="font-sans text-xs font-semibold text-stone-300 hover:text-white underline underline-offset-4 py-1 cursor-pointer"
                    >
                      Use Name Search Instead
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Camera className="h-7 w-7 text-copper shrink-0" />
                  <p className="font-sans text-xs text-stone-300">
                    Point your camera at a guest&apos;s QR pass
                  </p>
                  <Button
                    variant="copper"
                    onClick={startScanner}
                    className="rounded-full font-bold text-xs px-6 py-3"
                  >
                    Turn On Camera
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ── Party Size Selector Overlay ─────────────────────────── */}
      {pendingSelection && (
        <div className="absolute inset-x-0 bottom-0 z-50 bg-void border-t-4 border-signal p-6 animate-in slide-in-from-bottom duration-150">
          <div className="flex flex-col gap-4 max-w-md mx-auto">
            <header className="text-center">
              <p className="font-mono text-[10px] uppercase text-signal tracking-[0.2em] mb-1">
                Group Ticket
              </p>
              <h2 className="font-display text-3xl uppercase text-paper leading-none">
                {pendingSelection.guestName}
              </h2>
              <p className="font-mono text-xs text-stone-300 mt-1">
                Remaining: {pendingSelection.remaining} of {pendingSelection.partySize}
              </p>
            </header>

            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedCount(num)}
                  disabled={num > pendingSelection.remaining}
                  className={cn(
                    'h-14 font-display text-2xl border-2 transition-none flex items-center justify-center cursor-pointer',
                    selectedCount === num
                      ? 'bg-signal border-signal text-void'
                      : num > pendingSelection.remaining
                        ? 'bg-ink border-ink text-paper/20 cursor-not-allowed'
                        : 'bg-transparent border-ink text-paper hover:border-signal/50'
                  )}
                >
                  {num}
                </button>
              ))}
            </div>

            <div className="flex gap-2.5 mt-1">
              <Button
                type="button"
                variant="outline"
                className="h-14 px-5 border-white/20 text-stone-200 hover:text-white"
                onClick={cancelPendingSelection}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="signal"
                className="flex-1 h-14 text-xl"
                onClick={() => confirmAdmission(pendingSelection.invitationId, selectedCount)}
              >
                Admit {selectedCount} {selectedCount === 1 ? 'Guest' : 'Guests'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Manual Name Search Panel ─────────────────────────────── */}
      {searchOpen && (
        <div className="absolute inset-0 z-50 bg-stone-950 flex flex-col animate-in fade-in duration-100">
          {/* Search header */}
          <div className="p-4 pt-6 sm:pt-8 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex-1 flex items-center gap-2 bg-stone-900 border-2 border-copper px-3 py-2 rounded-xl">
                <Search className="h-4 w-4 text-copper shrink-0" aria-hidden="true" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  placeholder="Type guest name or email..."
                  className="flex-1 bg-transparent font-sans text-sm text-white placeholder:text-stone-400 outline-none"
                  aria-label="Search guest by name or email"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('')
                      setSearchResults([])
                      setSearchError(null)
                    }}
                    aria-label="Clear search"
                    className="cursor-pointer"
                  >
                    <X className="h-4 w-4 text-stone-400 hover:text-white transition-colors" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={closeSearch}
                className="font-sans text-xs font-semibold text-stone-300 hover:text-white transition-colors whitespace-nowrap px-2 py-2 cursor-pointer"
                aria-label="Close search"
              >
                Cancel
              </button>
            </div>
            <p className="font-sans text-xs text-stone-400 mt-2 pl-1">
              Use this when a guest&apos;s QR code is unavailable or won&apos;t scan.
            </p>
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto">
            {searchLoading && (
              <div className="flex items-center justify-center py-16">
                <p className="font-mono text-xs uppercase tracking-widest text-stone-300 animate-pulse">
                  Searching...
                </p>
              </div>
            )}

            {!searchLoading && searchError && (
              <div className="flex flex-col items-center justify-center py-16 px-6 gap-3 text-center">
                <AlertTriangle className="h-8 w-8 text-amber-400" aria-hidden="true" />
                <p className="font-sans text-sm font-semibold text-white">Search unavailable</p>
                <p className="font-sans text-xs text-stone-300 max-w-xs">{searchError}</p>
              </div>
            )}

            {!searchLoading && !searchError && searchQuery.trim().length >= 2 && searchResults.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 gap-3 px-6 text-center">
                <Users className="h-10 w-10 text-stone-600" aria-hidden="true" />
                <p className="font-sans text-sm font-semibold text-stone-200">No guests found</p>
                <p className="font-sans text-xs text-stone-400">
                  Check the spelling, try their email, or scan their QR pass.
                </p>
              </div>
            )}

            {!searchLoading && !searchError && searchResults.length > 0 && (
              <div className="flex flex-col divide-y divide-white/10">
                {searchResults.map((r) => {
                  const isAlreadyCheckedIn = r.invitationStatus === 'checked_in'
                  return (
                    <div
                      key={r.invitationId}
                      className="w-full flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-xl text-white leading-tight truncate">
                          {r.guestName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                          <span className="font-sans text-xs text-stone-300">
                            {r.partySize} {r.partySize === 1 ? 'guest' : 'guests'}
                          </span>
                          {r.seatInfo && (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                              {r.seatInfo}
                            </span>
                          )}
                          {r.phone && (
                            <span className="font-mono text-[10px] text-stone-400">{r.phone}</span>
                          )}
                        </div>
                      </div>

                      {isAlreadyCheckedIn ? (
                        <span className="shrink-0 inline-flex items-center gap-1.5 font-sans text-xs font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 rounded-full">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Checked In
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="copper"
                          size="sm"
                          disabled={processing}
                          onClick={() => processScan(r.invitationId)}
                          className="shrink-0 rounded-full px-4 font-bold text-xs"
                          aria-label={`Admit ${r.guestName}`}
                        >
                          Admit
                        </Button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {!searchQuery && (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <Search className="h-10 w-10 text-stone-700" aria-hidden="true" />
                <p className="font-sans text-xs text-stone-400">
                  Type a guest&apos;s name or email to search
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Status Panel Flood ───────────────────────────────────── */}
      <footer className="shrink-0 min-h-36 flex items-stretch border-t border-white/10">
        {processing ? (
          <div className="w-full bg-stone-900 flex items-center justify-center animate-pulse">
            <h2 className="font-display text-3xl sm:text-4xl text-stone-300 tracking-widest uppercase">
              Checking pass...
            </h2>
          </div>
        ) : result ? (
          <button
            type="button"
            onClick={dismissResult}
            className={cn(
              'w-full flex flex-col items-center justify-center p-5 text-center animate-in fade-in duration-75 cursor-pointer',
              result.status === 'success'
                ? 'bg-admitted'
                : result.status === 'duplicate'
                  ? 'bg-signal'
                  : 'bg-denied'
            )}
          >
            <h2
              className={cn(
                'font-display text-4xl sm:text-5xl uppercase leading-none tracking-tight',
                result.status === 'error' ? 'text-white' : 'text-void'
              )}
            >
              {result.status === 'success'
                ? 'ADMITTED'
                : result.status === 'duplicate'
                  ? 'ALREADY ENTERED'
                  : 'DENIED'}
            </h2>
            <p
              className={cn(
                'font-sans text-sm sm:text-base mt-2 font-bold tracking-tight',
                result.status === 'error' ? 'text-white/90' : 'text-void/85'
              )}
            >
              {result.status === 'success'
                ? result.guestName
                : result.status === 'duplicate'
                  ? `${result.guestName} · Checked in at ${new Date(result.enteredAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                  : result.message}
            </p>
            {result.status === 'success' && (result.tier || result.seatInfo) && (
              <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                {result.tier && (
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-void/15 text-void">
                    {result.tier}
                  </span>
                )}
                {result.seatInfo && (
                  <span className="font-mono text-xs text-void/75 uppercase tracking-wider">
                    {result.seatInfo}
                  </span>
                )}
              </div>
            )}
            <span
              className={cn(
                'font-sans text-[10px] mt-2 opacity-75',
                result.status === 'error' ? 'text-white' : 'text-void'
              )}
            >
              Tap to scan next
            </span>
          </button>
        ) : (
          <div className="w-full bg-stone-900 flex items-center justify-center">
            <h2 className="font-display text-3xl sm:text-4xl text-stone-500 tracking-widest uppercase">
              Ready to scan
            </h2>
          </div>
        )}
      </footer>
    </div>
  )
}
