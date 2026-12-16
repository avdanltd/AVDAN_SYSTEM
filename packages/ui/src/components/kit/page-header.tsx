import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'

/** Page title row: h1, optional one-line description, actions on the right (wrapping on phones). */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <div data-page-header className={cn('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <h1 className="text-[clamp(1.5rem,2.4vw,2rem)] font-bold leading-tight tracking-[-0.02em]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Content width wrapper: 1376px max, matches the customer ecosystem. */
export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[1376px]', className)}>{children}</div>
}

/** Page padding and rhythm inside a workspace shell (which already caps the width at 1376px). */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-[18px] px-7 pt-6 max-lg:px-5 max-sm:gap-3.5 max-sm:px-4 max-sm:pt-4 [&>[data-page-header]]:mb-0', className)}>
      {children}
    </div>
  )
}

/** A bordered 16px-radius surface. `pad` adds the standard padding. */
export function Panel({
  children,
  className,
  pad = true,
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  pad?: boolean
  as?: 'section' | 'div' | 'article'
}) {
  return (
    <Tag className={cn('rounded-2xl border border-border bg-card text-card-foreground', pad && 'p-5 max-sm:p-4', className)}>
      {children}
    </Tag>
  )
}
