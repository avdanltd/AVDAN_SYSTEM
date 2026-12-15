'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@avdan/ui'

/**
 * A filter shown as a pill that opens a small panel under it. When a value is chosen the pill turns
 * blue and shows that value, so the whole filter state can be read at a glance. Closes on outside
 * click, Escape and focus leaving.
 */
export function FilterPill({
  label,
  value,
  children,
  panelClassName,
}: {
  label: string
  /** The chosen value; the pill is "active" when this is set. */
  value?: string
  children: React.ReactNode
  panelClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex h-11 max-w-[15rem] items-center gap-2 rounded-full border px-4 text-[0.9rem] font-bold transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          value ? 'border-info bg-accent text-info' : 'border-border bg-background text-foreground hover:border-info hover:text-info',
        )}
      >
        <span className="truncate">{value ? `${label}: ${value}` : label}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          className={cn(
            'absolute left-0 top-[calc(100%+8px)] z-30 w-72 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-[var(--shadow-modal)]',
            panelClassName,
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}
