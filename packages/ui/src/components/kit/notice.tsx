import type { ReactNode } from 'react'
import { X } from 'lucide-react'

import { cn } from '../../lib/utils'

export type NoticeTone = 'blue' | 'gold' | 'red' | 'green'

const TONES: Record<NoticeTone, string> = {
  blue: 'border-info/30 bg-info-muted text-foreground',
  gold: 'border-warning/40 bg-warning-muted text-foreground',
  red: 'border-destructive/30 bg-destructive/10 text-foreground',
  green: 'border-success/30 bg-success-muted text-foreground',
}
const ICON_TONES: Record<NoticeTone, string> = {
  blue: 'text-info',
  gold: 'text-warning',
  red: 'text-destructive',
  green: 'text-success',
}

/**
 * Inline banner. `role="status"` (polite) by default; pass `urgent` for role="alert".
 * `onDismiss` renders a 44px close control; keep dismissal state in the caller.
 */
export function Notice({
  tone = 'blue',
  icon,
  children,
  action,
  onDismiss,
  dismissLabel = 'Dismiss',
  urgent = false,
  className,
}: {
  tone?: NoticeTone
  icon?: ReactNode
  children: ReactNode
  action?: ReactNode
  onDismiss?: () => void
  dismissLabel?: string
  urgent?: boolean
  className?: string
}) {
  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-2.5 text-sm', TONES[tone], className)}
    >
      {icon && <span aria-hidden className={cn('shrink-0', ICON_TONES[tone])}>{icon}</span>}
      <div className="min-w-0 flex-1 basis-56">{children}</div>
      {action && <div className="flex shrink-0 items-center">{action}</div>}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="-my-1 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-black/5 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
