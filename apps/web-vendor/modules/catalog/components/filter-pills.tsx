import { cn } from '@avdan/ui'

/** Horizontally scrolling status pills with live counts. Plain buttons: each is a 44px target and announces its pressed state. */
export function FilterPills<T extends string>({
  filters,
  value,
  counts,
  onChange,
  label,
}: {
  filters: { value: T; label: string }[]
  value: T
  counts: Record<T, number>
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {filters.map((f) => (
        <button
          key={f.value}
          type="button"
          aria-pressed={value === f.value}
          onClick={() => onChange(f.value)}
          className={cn(
            'flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
            value === f.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary/60',
          )}
        >
          {f.label}
          <span className={cn('tnum rounded-full px-2 text-xs', value === f.value ? 'bg-white/20' : 'bg-secondary text-muted-foreground')}>
            {counts[f.value]}
          </span>
        </button>
      ))}
    </div>
  )
}
