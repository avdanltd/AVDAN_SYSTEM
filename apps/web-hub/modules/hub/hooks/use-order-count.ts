import { useInboundOrders } from './use-inbound-orders'

/** How many orders are in a status group (the API's own total, not the rows on screen).
 *  `undefined` lists every active order. */
export function useOrderCount(status: string | undefined) {
  const params: Record<string, string> = { page_size: '1' }
  if (status) params.status = status
  const { data, error } = useInboundOrders(params)
  return { total: data?.total, error }
}
