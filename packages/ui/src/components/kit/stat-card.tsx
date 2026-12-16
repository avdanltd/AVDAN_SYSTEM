import type { ComponentType, ReactNode } from 'react'

import { Skeleton } from '../ui/skeleton'
import { cn } from '../../lib/utils'

/** A figure with a label. `tone="blue"` is the filled revenue panel (one per screen). */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  loading = false,
  href,
  linkAs: LinkAs,
  className,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'blue'
  loading?: boolean
  href?: string
  /** The app's router link (e.g. next/link) so `href` navigates client-side. */
  linkAs?: ComponentType<{ href: string; className?: string; children?: ReactNode }>
  className?: string
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className={cn('text-sm font-bold', tone === 'blue' ? 'text-primary-foreground/85' : 'text-muted-foreground')}>
          {label}
        </p>
        {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-28" />
      ) : (
        <p className="tnum mt-1 text-[clamp(1.4rem,2.2vw,1.9rem)] font-bold leading-tight tracking-[-0.02em]">{value}</p>
      )}
      {hint && (
        <p className={cn('mt-1 text-xs', tone === 'blue' ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
          {hint}
        </p>
      )}
    </>
  )
  const cls = cn(
    'block rounded-2xl border p-5 max-sm:p-4',
    tone === 'blue' ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-card text-card-foreground',
    href && 'transition-colors hover:border-primary/50',
    className,
  )
  if (!href) return <div className={cls}>{body}</div>
  return LinkAs ? (
    <LinkAs href={href} className={cls}>{body}</LinkAs>
  ) : (
    <a href={href} className={cls}>{body}</a>
  )
}
