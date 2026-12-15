'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, PackageX } from 'lucide-react'

import { ROUTES } from '@/config/routes'
import { Notice } from '@/components/ui-vendor'
import { useAttention } from '../hooks/use-attention'

/** A soft falling two-note, played once. Deliberately unlike the repeating new-order chime. */
function playNotice(ctx: AudioContext) {
  const now = ctx.currentTime
  ;[520, 330].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    const start = now + i * 0.3
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.4, start + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.3)
  })
}

/**
 * Amber notice under the top bar while any product is rejected. New orders are the red pill in the
 * bar itself; this one differs in colour, wording and sound so the two are never confused.
 * Dismissing hides it for the current count only: it returns when another product is rejected.
 * The sound plays once per increase (poll results are de-duplicated by comparing with the last count).
 */
export function RejectedProductAlert() {
  const { data } = useAttention()
  const count = data?.products ?? 0
  const heard = useRef(0)
  const [dismissedAt, setDismissedAt] = useState(0)

  useEffect(() => {
    const isNew = count > heard.current
    heard.current = count
    if (!isNew || typeof window.AudioContext === 'undefined') return
    const ctx = new window.AudioContext()
    // Browsers hold audio back until the first click on the page; play then if need be.
    const play = () => void ctx.resume().then(() => playNotice(ctx)).catch(() => undefined)
    if (ctx.state === 'running') playNotice(ctx)
    else window.addEventListener('pointerdown', play, { once: true })
    return () => {
      window.removeEventListener('pointerdown', play)
      window.setTimeout(() => void ctx.close().catch(() => undefined), 1_000)
    }
  }, [count])

  if (count <= 0 || dismissedAt >= count) return null

  return (
    <Notice
      tone="gold"
      urgent
      icon={<PackageX className="h-5 w-5" />}
      onDismiss={() => setDismissedAt(count)}
      dismissLabel="Dismiss rejected products notice"
      action={
        <Link
          href={`${ROUTES.products}?show=rejected`}
          className="inline-flex min-h-11 items-center gap-1 font-bold text-foreground underline underline-offset-4"
        >
          Review <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      }
    >
      <b>{count === 1 ? '1 product needs changes' : `${count} products need changes`}</b>
      <span className="text-muted-foreground"> — AVDAN did not approve {count === 1 ? 'it' : 'them'}. This is not a new order.</span>
    </Notice>
  )
}
