import { useQueries } from '@tanstack/react-query'
import { ordersService } from '../services/orders.service'
import { TABS, type TabKey } from '../lib/status'

/** Counts for the tabs that need a badge, from the service's own total (a page of one row per tab).
 * History has no badge: it holds 11 statuses and only grows. */
export function useTabCounts(): Partial<Record<TabKey, number>> {
  const tabs = TABS.filter((t) => t.key !== 'history')
  const results = useQueries({
    queries: tabs.map((t) => ({
      queryKey: ['vendor-orders', 'count', t.statuses.join(',')],
      // The API takes a comma-separated list, so a tab is one request however many statuses it holds.
      queryFn: () => ordersService.getOrders({ status: t.statuses.join(','), page: '1', page_size: '1' }),
      refetchInterval: 30_000,
      select: (d: { total: number }) => d.total,
    })),
  })
  const counts: Partial<Record<TabKey, number>> = {}
  tabs.forEach((t, i) => {
    const n = results[i]?.data
    if (typeof n === 'number') counts[t.key] = n
  })
  return counts
}
