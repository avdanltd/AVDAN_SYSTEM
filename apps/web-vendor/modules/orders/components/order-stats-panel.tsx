'use client'

import { useState } from 'react'
import { ORDER_GROUP_COLORS, bucketLabel, presetRange, type RangePreset } from '@avdan/types'
import { Button, Card, CardContent, DateRangeBar, OrderStatsCharts, Skeleton, cn } from '@avdan/ui'
import { formatPrice } from '@/lib/format'
import { useOrderStats } from '../hooks/use-order-stats'

/**
 * Order numbers for the store at a glance: how many orders in the chosen period, split by where
 * they stand (awaiting payment, in progress, delivered, release pending, completed, cancelled,
 * disputes), with a day / week / month histogram. Tap a status to narrow the chart to it.
 */
export function OrderStatsPanel() {
  const [preset, setPreset] = useState<RangePreset>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [group, setGroup] = useState('')
  const [asTable, setAsTable] = useState(false)

  const range = preset === 'custom' ? { from: customFrom, to: customTo } : presetRange(preset)
  const params: Record<string, string> = {}
  if (range.from) params.date_from = range.from
  if (range.to) params.date_to = range.to
  if (group) params.group = group

  const { data, isLoading, isError, refetch } = useOrderStats(params)

  return (
    <Card className="shadow-card">
      <CardContent className="space-y-4 p-4">
        <DateRangeBar
          preset={preset}
          customFrom={customFrom}
          customTo={customTo}
          onPreset={setPreset}
          onCustomFrom={setCustomFrom}
          onCustomTo={setCustomTo}
        />

        {isError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm text-destructive">
            <span>Couldn&apos;t load your order numbers.</span>
            <Button size="sm" variant="outline" className="min-h-11" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">Orders in this period</p>
                {isLoading ? (
                  <Skeleton className="mt-1 h-9 w-20" />
                ) : (
                  <p className="font-display text-3xl font-semibold tabular-nums text-foreground">{data?.total ?? 0}</p>
                )}
                {data && (
                  <p className="text-xs text-muted-foreground">{formatPrice(data.value_kobo)} in paid orders (your prices)</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {(data?.groups ?? []).map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => setGroup(group === g.key ? '' : g.key)}
                    aria-pressed={group === g.key}
                    aria-label={`${g.label}, ${g.count} orders`}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px]',
                      group === g.key
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-secondary',
                    )}
                  >
                    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: ORDER_GROUP_COLORS[g.key] }} />
                    {g.label} <span className="tabular-nums">{g.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <Skeleton className="h-60 w-full" />
            ) : !data || data.total === 0 ? (
              <p className="flex h-32 items-center justify-center text-sm text-muted-foreground">No orders in this period.</p>
            ) : (
              <>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11"
                    aria-pressed={asTable}
                    onClick={() => setAsTable((v) => !v)}
                  >
                    {asTable ? 'View as charts' : 'View as table'}
                  </Button>
                </div>
                {asTable ? (
                  <div
                    className="overflow-x-auto rounded-xl border border-border"
                    role="region"
                    aria-label="Orders per month table"
                    tabIndex={0}
                  >
                    <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                      <caption className="sr-only">
                        Orders per {data.bucket} for the chosen period, by status, with the paid value of your sales
                      </caption>
                      <thead className="bg-secondary text-xs font-semibold text-muted-foreground">
                        <tr>
                          <th scope="col" className="px-3 py-2">Period</th>
                          <th scope="col" className="px-3 py-2 text-right">Orders</th>
                          {data.groups.map((g) => (
                            <th key={g.key} scope="col" className="px-3 py-2 text-right">{g.label}</th>
                          ))}
                          <th scope="col" className="px-3 py-2 text-right">Paid value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {data.series.map((p) => (
                          <tr key={p.bucket}>
                            <th scope="row" className="px-3 py-2 font-medium text-foreground">{bucketLabel(p.bucket, data.bucket)}</th>
                            <td className="px-3 py-2 text-right text-foreground">{p.total}</td>
                            {data.groups.map((g) => (
                              <td key={g.key} className="px-3 py-2 text-right text-muted-foreground">{p.by_group[g.key] ?? 0}</td>
                            ))}
                            <td className="px-3 py-2 text-right text-foreground">{formatPrice(p.value_kobo ?? 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <OrderStatsCharts data={data} formatMoney={formatPrice} valueLabel="your sales" />
                )}
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
