'use client'

import type { ReactNode } from 'react'
import { Search } from 'lucide-react'

import { cn } from '../../lib/utils'

export interface FilterOption<V extends string = string> {
  value: V
  label: string
  count?: number
}

/** Row holding search and selects; wraps, and the search takes its own line on phones. */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex min-w-0 flex-wrap items-center gap-2.5', className)}>{children}</div>
}

/** Segmented status filter with counts. Scrolls sideways when it does not fit. */
export function FilterTabs<V extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: FilterOption<V>[]
  value: V
  onChange: (value: V) => void
  /** Names the group for screen readers, e.g. "Order status". */
  label: string
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex w-fit max-w-full gap-1 overflow-x-auto rounded-[13px] border border-border bg-secondary p-1', className)}
    >
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] border px-3 text-[13px] font-bold focus-visible:-outline-offset-2',
              selected ? 'border-border bg-card text-info shadow-sm' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {o.label}
            {o.count !== undefined && <span className="tnum rounded-full bg-info-muted px-1.5 text-[11px] text-info">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  label,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Accessible name; defaults to the placeholder. */
  label?: string
  className?: string
}) {
  return (
    <label
      className={cn(
        'flex min-h-11 min-w-44 max-w-[480px] flex-1 items-center gap-2 rounded-[11px] border border-border bg-card px-3 text-muted-foreground',
        'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-ring max-sm:max-w-none max-sm:basis-full',
        className,
      )}
    >
      <Search className="h-4 w-4 shrink-0" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        className="h-11 w-full min-w-0 border-0 bg-transparent text-sm text-foreground outline-none focus-visible:outline-none"
      />
    </label>
  )
}

export function FilterSelect<V extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string
  value: V
  onChange: (value: V) => void
  options: { value: V; label: string }[]
  className?: string
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => {
        const next = options.find((o) => o.value === e.target.value)
        if (next) onChange(next.value)
      }}
      className={cn('min-h-11 min-w-0 max-w-full rounded-[11px] border border-border bg-card px-3 text-sm text-foreground max-sm:flex-1', className)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
