'use client'

import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

import { badgeCount } from '@avdan/ui'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useAttentionSummary } from '../hooks/use-attention'

/** "Action needed · n" in the header; opens the most urgent queue. Hidden when nothing waits.
 *  Roles that cannot action the queues see the same count worded as open queues. */
export function ActionNeededAlert() {
  const { total, href } = useAttentionSummary()
  const canAct = useCan('dispatch:edit', 'vendors:edit', 'payouts:edit', 'products:edit', 'disputes:resolve')
  const badge = badgeCount(total)
  if (!badge) return null
  const label = canAct ? 'Action needed' : 'Open queues'
  return (
    <Link
      href={href}
      aria-label={`${label}: ${badge}`}
      className="mr-1 inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-[11px] bg-destructive/10 px-3 text-sm font-bold text-destructive max-sm:mr-0 max-sm:gap-1 max-sm:px-2 max-sm:text-xs"
    >
      <AlertTriangle className="h-[18px] w-[18px] max-sm:h-4 max-sm:w-4" aria-hidden />
      <span className="max-sm:hidden">{label}</span>
      <span className="tnum min-w-[22px] rounded-full bg-destructive px-1.5 text-center text-xs text-destructive-foreground">{badge}</span>
    </Link>
  )
}
