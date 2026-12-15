import { useCallback, useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import type { OrderStatus } from '@avdan/types'
import { ordersService } from '../services/orders.service'
import type { VendorOrder } from '../types'

export const PAGE_SIZE = 20

/**
 * One queue tab. The incoming service takes a single status, so a tab with several statuses reads
 * each one by page and merges the results newest first. A row is shown only when every status that
 * still has older pages is known to have nothing newer unseen, so paging never skips an order.
 * `total` is the sum of the service's own totals, never a count of what was loaded.
 */
export function useOrderTab(statuses: OrderStatus[]) {
  const [pages, setPages] = useState<Record<string, number>>({})
  const key = statuses.join(',')

  const specs = useMemo(
    () =>
      statuses.flatMap((status) =>
        Array.from({ length: pages[`${key}:${status}`] ?? 1 }, (_, i) => ({ status, page: i + 1 })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, pages],
  )

  const results = useQueries({
    queries: specs.map(({ status, page }) => ({
      queryKey: ['vendor-orders', 'list', status, page],
      queryFn: () => ordersService.getOrders({ status, page: String(page), page_size: String(PAGE_SIZE) }),
      refetchInterval: 30_000,
    })),
  })

  const view = useMemo(() => {
    const perStatus = statuses.map((status) => {
      const rows: { spec: (typeof specs)[number]; data?: (typeof results)[number]['data'] }[] = []
      specs.forEach((spec, i) => {
        if (spec.status === status) rows.push({ spec, data: results[i]?.data })
      })
      const loaded = rows.flatMap((r) => r.data?.items ?? [])
      const total = rows[0]?.data?.total ?? 0
      const lastLoaded = rows[rows.length - 1]?.data
      const more = lastLoaded ? loaded.length < total : false
      return { status, loaded, total, more, oldest: loaded.length ? (loaded[loaded.length - 1]?.created_at ?? null) : null }
    })

    // Anything older than the newest "frontier" of a status with unloaded pages might be incomplete.
    const frontier = perStatus
      .filter((p) => p.more && p.oldest)
      .map((p) => p.oldest as string)
      .sort()
      .pop()

    const all: VendorOrder[] = perStatus
      .flatMap((p) => p.loaded)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : a.id < b.id ? 1 : -1))
    const items = frontier ? all.filter((o) => o.created_at >= frontier) : all
    const blocking = frontier ? perStatus.filter((p) => p.more && p.oldest === frontier).map((p) => p.status) : []

    return {
      items,
      total: perStatus.reduce((n, p) => n + p.total, 0),
      hasMore: perStatus.some((p) => p.more),
      blocking,
    }
  }, [results, specs, statuses])

  const loadMore = useCallback(() => {
    setPages((cur) => {
      const next = { ...cur }
      // Advance the status holding the view back, or every status with more pages when none block.
      const targets = view.blocking.length ? view.blocking : statuses
      for (const status of targets) {
        const k = `${key}:${status}`
        next[k] = (cur[k] ?? 1) + 1
      }
      return next
    })
  }, [key, statuses, view.blocking])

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
