'use client'

import type { ComponentType, ReactNode } from 'react'
import { Bell, Volume2, VolumeX } from 'lucide-react'

import { badgeCount } from '../../lib/money'
import { cn } from '../../lib/utils'

/**
 * "NEW PARCEL 3" with its mute button, joined. Presentational: the chime and the title flash are
 * run once by the shell (useAlertChime, useTitleFlash), so the pill may be placed twice (desktop
 * header, phone strip). Renders nothing when nothing is waiting.
 */
export function AlertPill({
  count,
  label,
  ariaLabel,
  href,
  linkAs: LinkAs,
  soundOn,
  onToggleSound,
  className,
}: {
  count: number
  label: string
  ariaLabel: string
  href: string
  linkAs: ComponentType<{ href: string; className?: string; children?: ReactNode; 'aria-label'?: string }>
  soundOn: boolean
  onToggleSound: () => void
  className?: string
}) {
  const badge = badgeCount(count)
  if (!badge) return null
  const Sound = soundOn ? Volume2 : VolumeX
  return (
    <div className={cn('flex items-stretch overflow-hidden rounded-[10px] bg-[#b52838] text-white', className)}>
      <LinkAs
        href={href}
        aria-label={ariaLabel}
        className="flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap px-3 text-[13px] font-bold uppercase focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        <Bell className={cn('h-4 w-4', soundOn && 'avdan-animate-bell-ring')} aria-hidden />
        {label} <span>{badge}</span>
      </LinkAs>
      <button
        type="button"
        onClick={onToggleSound}
        aria-label={soundOn ? 'Mute alert sound' : 'Unmute alert sound'}
        title={soundOn ? 'Mute alert sound' : 'Unmute alert sound'}
        className="grid min-h-11 w-11 place-items-center border-l border-white/30 focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        <Sound className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}
