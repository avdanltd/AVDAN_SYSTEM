'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { cn } from '../../lib/utils'

export interface PaginationProps {
  /** Current page, starting at 1. */
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** With pageSize, shows "Showing 21–40 of 134". */
  total?: number
  pageSize?: number
  /** `centered` for shopping lists; `bar` for the footer of a data table. */
  variant?: 'centered' | 'bar'
  /** Noun for the result count, e.g. "products". */
  noun?: string
  className?: string
}

/** Page numbers to show: always first and last, a window around the current page, ellipses between. */
export function pageWindow(current: number, total: number): (number | 'gap-start' | 'gap-end')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, 'gap-end', total]
  if (current >= total - 3) return [1, 'gap-start', total - 4, total - 3, total - 2, total - 1, total]
  return [1, 'gap-start', current - 1, current, current + 1, 'gap-end', total]
}

const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

/**
 * The shared pager for every AVDAN web app: a soft pill track, a glowing brand-coloured current page,
 * round previous/next controls, a compact "Page 3 of 12" on phones and a result range underneath.
 */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  total,
  pageSize,
  variant = 'centered',
  noun = 'results',
  className,
}: PaginationProps) {
  const [jump, setJump] = useState('')
  if (totalPages <= 1 && !(variant === 'bar' && total)) return null

  const go = (p: number) => {
    if (p >= 1 && p <= totalPages && p !== page) onPageChange(p)
  }
  const from = total && pageSize ? (page - 1) * pageSize + 1 : null
  const to = total && pageSize ? Math.min(page * pageSize, total) : null
  const summary =
    from !== null && to !== null && total
      ? `Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()} ${noun}`
      : total
        ? `${total.toLocaleString()} ${noun}`
        : null

  const step = (dir: 'prev' | 'next') => {
    const disabled = dir === 'prev' ? page <= 1 : page >= totalPages
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => go(dir === 'prev' ? page - 1 : page + 1)}
        aria-label={dir === 'prev' ? 'Previous page' : 'Next page'}
        className={cn(
          'group inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground transition-all duration-200',
          'hover:bg-background hover:text-primary hover:shadow-sm active:scale-95',
          'disabled:pointer-events-none disabled:opacity-35',
          ring,
        )}
      >
        {dir === 'prev' && (
          <ChevronLeft className="h-[18px] w-[18px] transition-transform group-hover:-translate-x-0.5" aria-hidden />
        )}
        <span className="hidden sm:inline">{dir === 'prev' ? 'Previous' : 'Next'}</span>
        {dir === 'next' && (
          <ChevronRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden />
        )}
      </button>
    )
  }

  // Past about ten pages, a box lets the shopper go straight to one.
  const jumper = totalPages > 10 && (
    <form
      className="flex items-center gap-2 text-sm text-muted-foreground"
      onSubmit={(e) => {
        e.preventDefault()
        const n = Math.min(Math.max(parseInt(jump, 10) || 0, 1), totalPages)
        if (jump) go(n)
        setJump('')
      }}
    >
      <label htmlFor="pager-jump">Go to page</label>
      <input
        id="pager-jump"
        value={jump}
        onChange={(e) => setJump(e.target.value.replace(/\D/g, '').slice(0, 4))}
        inputMode="numeric"
        placeholder={`1–${totalPages}`}
        className="h-9 w-20 rounded-full border border-border bg-background px-3 text-center text-foreground tabular-nums placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <button type="submit" className="h-9 rounded-full px-3 font-semibold text-primary hover:bg-secondary">
        Go
      </button>
    </form>
  )

  const track = totalPages > 1 && (
    <nav
      aria-label="Pagination"
      className="inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-secondary/70 p-1.5 shadow-sm"
    >
      {step('prev')}

      {/* Phones: one compact label instead of a row of numbers that would overflow. */}
      <span className="px-3 text-sm font-semibold tabular-nums text-foreground sm:hidden" aria-live="polite">
        Page {page} <span className="font-normal text-muted-foreground">of {totalPages}</span>
      </span>

      <ul className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, totalPages).map((p) =>
          typeof p === 'string' ? (
            <li key={p} aria-hidden className="flex h-10 w-7 items-center justify-center text-muted-foreground">
              ···
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                onClick={() => go(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 min-w-10 items-center justify-center rounded-full px-2 text-sm font-semibold tabular-nums transition-all duration-200',
                  ring,
                  p === page
                    ? 'scale-105 bg-primary text-primary-foreground shadow-[0_6px_16px_-4px_hsl(var(--primary)/0.6)]'
                    : 'text-foreground hover:bg-background hover:text-primary hover:shadow-sm active:scale-95',
                )}
              >
                {p}
              </button>
            </li>
          ),
        )}
      </ul>

      {step('next')}
    </nav>
  )

  if (variant === 'bar') {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row',
          className,
        )}
      >
        <p className="text-sm text-muted-foreground">{summary}</p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          {jumper}
          {track}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col items-center gap-3 pt-8', className)}>
      {track}
      {jumper}
      {summary && <p className="text-sm text-muted-foreground">{summary}</p>}
    </div>
  )
}
