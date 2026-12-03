'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { ArrowRight, PackageX } from 'lucide-react'

import { ROUTES } from '@/config/routes'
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
 * Amber strip under the top bar while any product is rejected. New orders are the red pill in the
 * bar itself; this one differs in colour, shape, wording and sound so the two aren't confused.
 */
export function RejectedProductAlert() {
  const { data } = useAttention()
  const count = data?.products ?? 0
  const heard = useRef(0)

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

  if (count <= 0) return null

  return (
    <Link
      href={`${ROUTES.products}?show=rejected`}
      role="alert"
      className="flex items-center gap-3 border-b-2 border-warning bg-warning-muted px-4 py-2.5 lg:px-6"
    >
      <PackageX className="h-5 w-5 shrink-0 text-warning motion-safe:animate-bounce" />
      <span className="min-w-0 flex-1 text-sm text-foreground">
        <strong className="font-extrabold uppercase tracking-wide">
          Product rejected{count > 1 ? ` (${count})` : ''}
        </strong>{' '}
        — {count === 1 ? 'a product was not approved' : `${count} products were not approved`}. This is not a new
        order.
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-foreground underline">
        See why <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  )
}
