import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'

export type PillTone = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple'

const TONES: Record<PillTone, string> = {
  neutral: 'bg-secondary text-muted-foreground',
  blue: 'bg-info-muted text-info',
  green: 'bg-success-muted text-success',
  amber: 'bg-warning-muted text-warning',
  red: 'bg-destructive/10 text-destructive',
  purple: 'bg-[hsl(var(--purple-muted))] text-[hsl(var(--purple))]',
}

/**
 * A short status label. The text always carries the meaning (colour is never the only signal);
 * pass `icon` for an extra glyph and `dot` for the leading marker.
 */
export function StatusPill({
  tone = 'neutral',
  children,
  icon,
  dot = false,
  className,
}: {
  tone?: PillTone
  children: ReactNode
  icon?: ReactNode
  dot?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold',
        TONES[tone],
        className,
      )}
    >
      {dot && <i aria-hidden className="h-2 w-2 rounded-full bg-current" />}
      {icon}
      {children}
    </span>
  )
}
