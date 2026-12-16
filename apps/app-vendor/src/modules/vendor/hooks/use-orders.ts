import { useMemo, useSyncExternalStore } from 'react'
import {
  onlineManager,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { toast } from '@avdan/mobile'

import { vendorService } from '../services/vendor.service'
import { NEXT_STATUS, QUEUES, type QueueKey } from '../lib/orders'
import type { PaginatedOrders, VendorOrder } from '../types'

export const PAGE_SIZE = 20

/** Live connectivity (NetInfo through TanStack's onlineManager, wired in the root layout). */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
    () => true,
  )
}

/**
 * One queue, read page by page with a single request per page (`?status=A,B&page=n`). `total` is
 * the server's own total for the whole queue, so "load more" can never skip an order.
 */
export function useOrderQueue(statuses: string) {
  const query = useInfiniteQuery({
    queryKey: ['vendor-orders', 'queue', statuses],
    queryFn: ({ pageParam }) => vendorService.getOrdersByStatus(statuses, pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.items.length, 0)
      return last.items.length > 0 && loaded < last.total ? all.length + 1 : undefined
    },
    // New paid orders are the vendor's primary alert; poll like web-vendor.
    refetchInterval: 30_000,
  })

  const items = useMemo(() => {
    // A new order arriving shifts later pages by one, so the same row can appear twice.
    const seen = new Set<string>()
    const out: VendorOrder[] = []
    for (const page of query.data?.pages ?? []) {
      for (const o of page.items) {
        if (!seen.has(o.id)) {
          seen.add(o.id)
          out.push(o)
        }
      }
    }
    return out
  }, [query.data])

  return {
    items,
    total: query.data?.pages[0]?.total ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    /** Rows are on screen but the latest refresh failed. */
    isStale: query.isError && items.length > 0,
    isRefetching: query.isRefetching && !query.isFetchingNextPage,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: () => void query.fetchNextPage(),
    refetch: () => void query.refetch(),
    dataUpdatedAt: query.dataUpdatedAt,
  }
}

/** Server totals for each queue (a one-row page apiece), for the pill badges and the home counters. */
export function useQueueCounts(): { counts: Partial<Record<QueueKey, number>>; isLoading: boolean; refetch: () => void } {
  const results = useQueries({
    queries: QUEUES.map((q) => ({
      queryKey: ['vendor-orders', 'count', q.statuses],
      queryFn: () => vendorService.getOrdersByStatus(q.statuses, 1, 1),
      refetchInterval: 30_000,
      select: (d: PaginatedOrders) => d.total,
    })),
  })
  const counts: Partial<Record<QueueKey, number>> = {}
  QUEUES.forEach((q, i) => {
    const n = results[i]?.data
    if (typeof n === 'number') counts[q.key] = n
  })
  return {
    counts,
    isLoading: results.some((r) => r.isLoading),
    refetch: () => results.forEach((r) => void r.refetch()),
  }
}

/** The latest few orders of any status, for the home screen. */
export function useRecentOrders() {
  return useQuery({
    queryKey: ['vendor-orders', 'recent'],
    queryFn: () => vendorService.getOrders(1, 5),
    refetchInterval: 30_000,
  })
}

/* ── Actions with an optimistic move ──────────────────────────────────────── */

type OrderAction = keyof typeof NEXT_STATUS
type Snapshot = { key: QueryKey; data: unknown }[]

const statusesIn = (key: QueryKey): string[] => String(key[key.length - 1] ?? '').split(',')

function snapshotOf(qc: QueryClient, orderId: string): Snapshot {
  return [
    ...qc.getQueriesData({ queryKey: ['vendor-orders'] }),
    ...qc.getQueriesData({ queryKey: ['vendor-order', orderId] }),
    ...qc.getQueriesData({ queryKey: ['attention'] }),
  ].map(([key, data]) => ({ key, data }))
}

function findOrder(qc: QueryClient, orderId: string): VendorOrder | undefined {
  const detail = qc.getQueryData<VendorOrder>(['vendor-order', orderId])
  if (detail) return detail
  for (const [, data] of qc.getQueriesData<InfiniteData<PaginatedOrders>>({ queryKey: ['vendor-orders', 'queue'] })) {
    for (const page of data?.pages ?? []) {
      const hit = page.items.find((o) => o.id === orderId)
      if (hit) return hit
    }
  }
  const recent = qc.getQueryData<PaginatedOrders>(['vendor-orders', 'recent'])
  return recent?.items.find((o) => o.id === orderId)
}

/** Moves the order between cached queues, counts and the detail view before the server answers. */
function moveOptimistically(qc: QueryClient, orderId: string, to: string) {
  const order = findOrder(qc, orderId)
  const from = order?.status
  qc.setQueryData<VendorOrder>(['vendor-order', orderId], (old) => (old ? { ...old, status: to } : old))

  for (const [key, data] of qc.getQueriesData<InfiniteData<PaginatedOrders>>({ queryKey: ['vendor-orders', 'queue'] })) {
    if (!data) continue
    const wantsTo = statusesIn(key).includes(to)
    const wasIn = data.pages.some((p) => p.items.some((o) => o.id === orderId))
    if (!wasIn && !(wantsTo && order)) continue
    qc.setQueryData<InfiniteData<PaginatedOrders>>(key, {
      ...data,
      pages: data.pages.map((p, i) => {
        let items = wasIn ? p.items.filter((o) => o.id !== orderId) : p.items
        let total = wasIn ? p.total - 1 : p.total
        if (wantsTo && order) {
          total += 1
          if (i === 0) items = [{ ...order, status: to }, ...items]
        }
        return { ...p, items, total: Math.max(0, total) }
      }),
    })
  }

  if (from) {
    for (const [key, data] of qc.getQueriesData<PaginatedOrders>({ queryKey: ['vendor-orders', 'count'] })) {
      if (!data) continue
      const set = statusesIn(key)
      const delta = (set.includes(to) ? 1 : 0) - (set.includes(from) ? 1 : 0)
      if (delta !== 0) qc.setQueryData<PaginatedOrders>(key, { ...data, total: Math.max(0, data.total + delta) })
    }
    if (from === 'PAID') {
      qc.setQueryData<{ orders: number; products: number; messages: number }>(['attention'], (old) =>
        old ? { ...old, orders: Math.max(0, old.orders - 1) } : old,
      )
    }
  }
}

/**
 * Accept / reject / mark ready. The order moves to its new queue immediately; if the request
 * fails everything is put back, and either way the affected lists, counts and chart refetch.
 */
export function useOrderActions(orderId: string) {
  const qc = useQueryClient()

  const settle = () => {
    for (const key of ['vendor-orders', 'vendor-order', 'attention', 'vendor-order-stats', 'vendor-analytics']) {
      void qc.invalidateQueries({ queryKey: [key] })
    }
  }

  function build<V>(action: OrderAction, run: (v: V) => Promise<VendorOrder>, onOk: () => void, failTitle: string) {
    return {
      mutationFn: run,
      onMutate: async (): Promise<{ snapshot: Snapshot }> => {
        await Promise.all([
          qc.cancelQueries({ queryKey: ['vendor-orders'] }),
          qc.cancelQueries({ queryKey: ['vendor-order', orderId] }),
          qc.cancelQueries({ queryKey: ['attention'] }),
        ])
        const snapshot = snapshotOf(qc, orderId)
        moveOptimistically(qc, orderId, NEXT_STATUS[action])
        return { snapshot }
      },
      onError: (e: Error, _v: V, ctx: { snapshot: Snapshot } | undefined) => {
        ctx?.snapshot.forEach(({ key, data }) => qc.setQueryData(key, data))
        // The API words a stale action as "Cannot transition order from X to Y"; say what happened.
        const stale = /cannot transition/i.test(e.message)
        toast.error(failTitle, stale ? 'This order was just changed elsewhere. It has been refreshed.' : e.message)
      },
      onSuccess: onOk,
      onSettled: settle,
    }
  }

  const accept = useMutation(
    build<void>('accept', () => vendorService.acceptOrder(orderId), () => toast.success('Order accepted', 'It is now marked as preparing.'), 'Could not accept order'),
  )
  const reject = useMutation(
    build<string>('reject', (reason) => vendorService.rejectOrder(orderId, reason), () => toast.info('Order rejected', 'The customer will be refunded automatically.'), 'Could not reject order'),
  )
  const markReady = useMutation(
    build<void>('ready', () => vendorService.markReady(orderId), () => toast.success('Marked ready for pickup', 'Dispatch can now assign a rider.'), 'Could not update order'),
  )

  return {
    accept,
    reject,
    markReady,
    isPending: accept.isPending || reject.isPending || markReady.isPending,
  }
}
