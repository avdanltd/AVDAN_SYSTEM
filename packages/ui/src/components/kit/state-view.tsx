import type { ReactNode } from 'react'

import { Button } from '../ui/button'
import { cn } from '../../lib/utils'
import alert from '../../assets/art/alert.svg'
import bell from '../../assets/art/bell.svg'
import chat from '../../assets/art/chat.svg'
import empty from '../../assets/art/empty.svg'
import error from '../../assets/art/error.svg'
import lock from '../../assets/art/lock.svg'
import orders from '../../assets/art/orders.svg'
import review from '../../assets/art/review.svg'
import search from '../../assets/art/search.svg'
import store from '../../assets/art/store.svg'
import transit from '../../assets/art/transit.svg'
import { assetUrl } from './asset-url'

const ART = { alert, bell, chat, empty, error, lock, orders, review, search, store, transit }

export type StateArt = keyof typeof ART

/**
 * Empty, error and gate screens. Pick the kind by situation, per the brief:
 *  - first use          -> action = create something
 *  - empty filter       -> action = clear filters
 *  - network error      -> action = retry (use <InlineError/> for the compact form)
 * Art is decorative (aria-hidden); the title and message carry the meaning.
 */
export function StateView({
  art = 'empty',
  title,
  message,
  action,
  secondary,
  children,
  className,
}: {
  art?: StateArt
  title: string
  message?: ReactNode
  action?: { label: string; onClick?: () => void; href?: string }
  secondary?: { label: string; onClick?: () => void; href?: string }
  children?: ReactNode
  className?: string
}) {
  const render = (a: { label: string; onClick?: () => void; href?: string }, variant: 'default' | 'outline') =>
    a.href ? (
      <Button asChild variant={variant} className="min-h-11">
        <a href={a.href}>{a.label}</a>
      </Button>
    ) : (
      <Button variant={variant} className="min-h-11" onClick={a.onClick}>
        {a.label}
      </Button>
    )
  return (
    <div className={cn('flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-10 text-center', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={assetUrl(ART[art])} alt="" aria-hidden width={96} height={96} className="mb-4 h-24 w-24" />
      <h2 className="text-xl font-bold tracking-[-0.01em]">{title}</h2>
      {message && <p className="mt-2 max-w-md text-sm text-muted-foreground">{message}</p>}
      {children}
      {(action || secondary) && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {action && render(action, 'default')}
          {secondary && render(secondary, 'outline')}
        </div>
      )}
    </div>
  )
}

/** Compact failure line with a retry control at the point of failure. */
export function InlineError({
  message = 'Could not load this. Check your connection and try again.',
  onRetry,
  retrying = false,
  className,
}: {
  message?: string
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm', className)}
    >
      <span className="font-medium text-destructive">{message}</span>
      {onRetry && (
        <Button size="sm" variant="outline" className="min-h-11" onClick={onRetry} disabled={retrying}>
          {retrying ? 'Retrying…' : 'Try again'}
        </Button>
      )}
    </div>
  )
}
