'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export interface Crumb {
  label: string
  href?: string
}

/**
 * Breadcrumb trail (Handoff 03 .crumbs): links in muted text, the current page last and in ink.
 *
 * Below 700px a long trail would push the current page off the edge, so the middle folds: the first
 * crumb, a tappable "…" (opens the whole trail), the parent and the current page stay. The current
 * page is never truncated; it wraps onto a second line instead. Wider screens always show the full trail.
 */
export function Crumbs({ items }: { items: Crumb[] }) {
  const [open, setOpen] = useState(false)
  const folded = items.length > 3 && !open
  const sep = <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
  const linkCls = 'inline-flex min-h-11 items-center whitespace-nowrap hover:text-info'

  const crumb = (c: Crumb, i: number, phone: boolean) => {
    const last = i === items.length - 1
    return (
      <span key={`${c.label}-${i}`} className={`flex items-center gap-2.5 max-lg:gap-1.5 ${last ? 'min-w-0 flex-1' : 'shrink-0'}`}>
        {c.href && !last ? (
          <Link href={c.href} className={`${linkCls} ${phone ? 'max-w-[9rem] truncate' : ''}`}>
            {c.label}
          </Link>
        ) : (
          <span className="min-w-0 py-1 leading-snug text-foreground" aria-current={last ? 'page' : undefined}>
            {c.label}
          </span>
        )}
        {!last && sep}
      </span>
    )
  }

  const phoneItems = folded
    ? [
        crumb(items[0] as Crumb, 0, true),
        <span key="more" className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={() => setOpen(true)} aria-label="Show the full path" className="grid h-11 min-w-9 place-items-center rounded-lg px-1.5 font-bold hover:text-info">
            …
          </button>
          {sep}
        </span>,
        crumb(items[items.length - 2] as Crumb, items.length - 2, true),
        crumb(items[items.length - 1] as Crumb, items.length - 1, true),
      ]
    : items.map((c, i) => crumb(c, i, true))

  return (
    <nav aria-label="Breadcrumb" className="mb-5 max-lg:mb-3">
      <div className="hidden min-h-[46px] flex-wrap items-center gap-x-2.5 text-[0.9rem] text-muted-foreground min-[701px]:flex">{items.map((c, i) => crumb(c, i, false))}</div>
      <div className="flex flex-wrap items-center gap-x-1.5 text-[0.82rem] text-muted-foreground min-[701px]:hidden">{phoneItems}</div>
    </nav>
  )
}

/** Page title with an optional intro line (Handoff 03 .pagehead). */
export function PageHead({ title, intro }: { title: string; intro?: string }) {
  return (
    <header className="mb-7 max-lg:mb-5">
      <h1 className="text-[clamp(1.9rem,3.2vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.04em] text-foreground">{title}</h1>
      {intro && <p className="mt-2.5 max-w-3xl text-muted-foreground">{intro}</p>}
    </header>
  )
}
