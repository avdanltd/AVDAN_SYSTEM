import Link from 'next/link'
import { X } from 'lucide-react'
import { cn } from '@avdan/ui'

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-[0.9375rem] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const idle = 'border-border bg-background text-foreground hover:border-info hover:bg-accent hover:text-info'
const on = 'border-info bg-accent text-info'

/** Pill filter (Handoff 03 .chip). Renders a link when `href` is given, else a toggle button. */
export function Chip({
  children,
  pressed,
  href,
  onClick,
}: {
  children: React.ReactNode
  pressed?: boolean
  href?: string
  onClick?: () => void
}) {
  const cls = cn(base, pressed ? on : idle)
  if (href) {
    return (
      <Link href={href} className={cls} aria-current={pressed ? 'true' : undefined}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" className={cls} aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}

/** A chosen filter that can be dismissed (the "chosen" chips row). */
export function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" className={cn(base, idle)} onClick={onRemove} aria-label={`Remove filter: ${label}`}>
      {label}
      <X className="h-4 w-4" aria-hidden />
    </button>
  )
}
