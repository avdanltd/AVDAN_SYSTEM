import { useQueries, useQuery } from '@tanstack/react-query'
import { disputesService } from '../services/disputes.service'
import type { DisputeOrder } from '../types'

/** The orders behind the disputes on screen, keyed by order id. The dispute record itself carries
 *  only ids, so names and amounts come from here. */
export function useDisputeOrders(orderIds: string[]) {
  return useQueries({
    queries: [...new Set(orderIds)].map((id) => ({
      queryKey: ['admin-dispute-order', id],
      queryFn: () => disputesService.getOrder(id),
      staleTime: 60_000,
    })),
    combine: (results) =>
      new Map<string, DisputeOrder>(results.flatMap((r) => (r.data ? [[r.data.id, r.data]] : []))),
  })
}

export function useDisputeOrder(orderId: string | undefined) {
  return useQuery({
    queryKey: ['admin-dispute-order', orderId],
    queryFn: () => disputesService.getOrder(orderId as string),
    enabled: !!orderId,
  })
}
