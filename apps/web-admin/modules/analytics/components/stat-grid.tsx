import { cn } from '@avdan/ui'

const COLUMNS = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' } as const

/**
 * Grid for StatCards: one column on the narrowest phones, so long naira figures never run into the
 * next card, two from 390px, then `cols` across on desktop.
 */
export function StatGrid({ cols, children }: { cols: keyof typeof COLUMNS; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3 [&>*]:min-w-0 [&_.tnum]:[overflow-wrap:anywhere]',
        COLUMNS[cols],
      )}
    >
      {children}
    </div>
  )
}
