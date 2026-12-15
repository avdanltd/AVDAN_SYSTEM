import type { QueryClient } from '@tanstack/react-query'

/** After any order transition: every list, the order itself, the counters and the dashboard. */
export function refreshOrderData(queryClient: QueryClient) {
  for (const key of ['vendor-orders', 'vendor-order', 'attention', 'vendor-stats', 'vendor-order-stats']) {
    void queryClient.invalidateQueries({ queryKey: [key] })
  }
}
