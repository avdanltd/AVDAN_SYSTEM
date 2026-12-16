'use client'

import { FilterTabs, InlineError, OrderStatsCharts, Panel, Skeleton, StatCard } from '@avdan/ui'
import { formatKobo } from '@/lib/format'
import { useOrderStats } from '../hooks/use-order-stats'

/** The groups worth a headline card; the labels and counts come from the server. */
const HEADLINE_GROUPS = ['in_progress', 'delivered', 'issues']

/**
 * "Order numbers" for the period chosen on the Orders page: how many orders were placed, split by
 * where they stand, with a day / week / month chart. Tap a group to filter the list below.
 */
export function OrderStatsPanel({
  params,
  group,
  onGroupChange,
}: {
  params: Record<string, string>
  group: string
  onGroupChange: (group: string, statuses: string) => void
}) {
  const { data, isLoading, isError, refetch } = useOrderStats(params)

  if (isError && !data) {
    return <InlineError message="Couldn't load the order numbers." onRetry={() => void refetch()} />
  }

  const groups = data?.groups ?? []
  const headline = groups.filter((g) => HEADLINE_GROUPS.includes(g.key))

  return (
    <>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard
          label="Orders placed"
          value={data?.total ?? '—'}
          hint={data ? `${formatKobo(data.value_kobo)} in paid orders (goods + delivery)` : undefined}
          loading={isLoading}
        />
        {isLoading
          ? HEADLINE_GROUPS.map((key) => <StatCard key={key} label="Loading" value="" loading />)
          : headline.map((g) => <StatCard key={g.key} label={g.label} value={g.count} hint="Selected period" />)}
      </div>

      <Panel className="min-w-0 space-y-4">
        <div>
          <h2 className="text-base font-bold">Order activity</h2>
          <p className="text-xs text-muted-foreground">Orders placed in this period. Pick a group to filter the list.</p>
        </div>
        {groups.length > 0 && (
          <FilterTabs
            label="Order group"
            value={group}
            onChange={(key) => {
              const next = groups.find((g) => g.key === key)
              if (!next || key === group) onGroupChange('', '')
              else onGroupChange(next.key, next.statuses.join(','))
            }}
            options={[
              { value: '', label: 'All', count: data?.total },
              ...groups.map((g) => ({ value: g.key, label: g.label, count: g.count })),
            ]}
          />
        )}
        {isLoading ? (
          <Skeleton className="h-60 w-full" />
        ) : !data || data.total === 0 ? (
          <p className="flex h-32 items-center justify-center text-sm text-muted-foreground">No orders in this period.</p>
        ) : (
          <OrderStatsCharts data={data} formatMoney={formatKobo} valueLabel="paid orders" />
        )}
      </Panel>
    </>
  )
}
