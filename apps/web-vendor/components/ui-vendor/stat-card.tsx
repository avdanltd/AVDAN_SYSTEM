import Link from 'next/link'
import type { ReactNode } from 'react'

import { Skeleton, cn } from '@avdan/ui'

/** A figure with a label. `tone="blue"` is the filled revenue panel (one per screen). */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  loading = false,
  href,
  className,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'blue'
  loading?: boolean
  href?: string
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
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}
