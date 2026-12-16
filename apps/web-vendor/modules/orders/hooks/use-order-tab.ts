import { useCallback, useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import type { OrderStatus } from '@avdan/types'
import { ordersService } from '../services/orders.service'
import type { VendorOrder } from '../types'

export const PAGE_SIZE = 20

/**
 * One queue tab. The incoming service filters on a comma-separated list of statuses and returns
 * newest first, so a tab is read page by page with one request per page. `total` is the service's
 * own total for the whole tab, never a count of what was loaded, so paging cannot skip an order.
 */
export function useOrderTab(statuses: OrderStatus[]) {
  const key = statuses.join(',')
  const [pageCount, setPageCount] = useState<{ key: string; pages: number }>({ key, pages: 1 })
  // Switching tab starts again at the first page.
  const pages = pageCount.key === key ? pageCount.pages : 1

  const results = useQueries({
    queries: Array.from({ length: pages }, (_, i) => ({
      queryKey: ['vendor-orders', 'list', key, i + 1],
      queryFn: () => ordersService.getOrders({ status: key, page: String(i + 1), page_size: String(PAGE_SIZE) }),
      refetchInterval: 30_000,
    })),
  })

  const view = useMemo(() => {
    const items: VendorOrder[] = results.flatMap((r) => r.data?.items ?? [])
    const total = results[0]?.data?.total ?? 0
    return { items, total, hasMore: items.length < total }
  }, [results])

  const loadMore = useCallback(() => setPageCount({ key, pages: pages + 1 }), [key, pages])

  const loadedAny = results.some((r) => r.data)
  const firstError = results.find((r) => r.isError && !r.data)
  return {
    items: view.items,
    total: view.total,
    hasMore: view.hasMore,
    loadMore,
    isLoading: !loadedAny && results.some((r) => r.isLoading),
    isError: Boolean(firstError) && !loadedAny,
    /** A page failed while others loaded: show the rows with a retry, not an empty screen. */
    partialError: Boolean(firstError) && loadedAny,
    isFetching: results.some((r) => r.isFetching),
    refetch: () => results.forEach((r) => void r.refetch()),
  }
}
