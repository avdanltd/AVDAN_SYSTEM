'use client'

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { InlineError, Panel, Skeleton } from '@avdan/ui'

// CSS custom properties, not literal hex, so the charts follow the theme.
const INK = 'hsl(var(--info))'
const MUTED = 'hsl(var(--muted-foreground))'
const BORDER = 'hsl(var(--border))'
const POPOVER = 'hsl(var(--popover))'

const COMPACT = new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 })

/** Axis label for money held in kobo: ₦12K. */
export const nairaTick = (kobo: number) => `₦${COMPACT.format(kobo / 100)}`

export interface ChartPoint {
  label: string
  value: number
}

export function ChartPanel({
  title,
  description,
  total,
  points,
  type,
  seriesName,
  format,
  tick,
  loading,
  failed,
  onRetry,
}: {
  title: string
  description: string
  /** The figure for the whole period, shown beside the title once loaded. */
  total?: string
  /** Undefined until loaded: nothing is drawn (and no zeros) when the request failed. */
  points: ChartPoint[] | undefined
  type: 'area' | 'bar'
  seriesName: string
  format?: (value: number) => string
  tick?: (value: number) => string
  loading: boolean
  failed: boolean
  onRetry: () => void
}) {
  const axis = { tick: { fontSize: 11, fill: MUTED }, tickLine: false, axisLine: false } as const
  const tooltip = {
    contentStyle: { background: POPOVER, border: `1px solid ${BORDER}`, borderRadius: 12, fontSize: 13 },
    labelStyle: { color: MUTED },
    itemStyle: { color: INK },
    cursor: { fill: BORDER, fillOpacity: 0.4 },
    formatter: (value: unknown): [string, string] => [format ? format(Number(value)) : String(value), seriesName],
  }
  return (
    <Panel className="min-w-0">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="text-base font-bold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {total && <p className="tnum text-lg font-bold">{total}</p>}
      </div>
      {failed && (
        <InlineError
          className="mb-3"
          message={points ? 'Could not refresh. Showing the last loaded figures.' : 'Could not load this chart.'}
          onRetry={onRetry}
        />
      )}
      {loading ? (
        <Skeleton className="h-60 w-full" />
      ) : !points ? null : points.every((p) => p.value === 0) ? (
        <p className="flex h-60 items-center justify-center text-sm text-muted-foreground">Nothing in this period.</p>
      ) : (
        <div className="h-60" role="img" aria-label={`${title}: ${description}`}>
          <ResponsiveContainer width="100%" height="100%">
            {type === 'area' ? (
              <AreaChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={BORDER} vertical={false} />
                <XAxis dataKey="label" minTickGap={16} {...axis} />
                <YAxis width={48} allowDecimals={false} tickFormatter={tick} {...axis} />
                <Tooltip {...tooltip} />
                <Area type="monotone" dataKey="value" stroke={INK} fill={INK} fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            ) : (
              <BarChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={BORDER} vertical={false} />
                <XAxis dataKey="label" minTickGap={16} {...axis} />
                <YAxis width={48} tickFormatter={tick} {...axis} />
                <Tooltip {...tooltip} />
                <Bar dataKey="value" fill={INK} radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  )
}
