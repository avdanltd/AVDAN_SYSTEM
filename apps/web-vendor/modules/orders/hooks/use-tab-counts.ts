import { useQueries } from '@tanstack/react-query'
import { ordersService } from '../services/orders.service'
import { TABS, type TabKey } from '../lib/status'

/** Counts for the tabs that need a badge, from the service's own totals (a page of one row each).
 * History has no badge: it holds 11 statuses and only grows. */
export function useTabCounts(): Partial<Record<TabKey, number>> {
  const targets = TABS.filter((t) => t.key !== 'history').flatMap((t) => t.statuses.map((status) => ({ tab: t.key, status })))
  const results = useQueries({
    queries: targets.map(({ status }) => ({
      queryKey: ['vendor-orders', 'count', status],
      queryFn: () => ordersService.getOrders({ status, page: '1', page_size: '1' }),
      refetchInterval: 30_000,
      select: (d: { total: number }) => d.total,
    })),
  })
  const counts: Partial<Record<TabKey, number>> = {}
  const unknown = new Set<TabKey>()
  targets.forEach((t, i) => {
    const n = results[i]?.data
    if (typeof n === 'number') counts[t.tab] = (counts[t.tab] ?? 0) + n
    else unknown.add(t.tab)
  })
  // A partial sum would be wrong: leave a tab unlabelled until every status has answered.
  unknown.forEach((t) => delete counts[t])
  return counts
}
