import { useQuery } from '@tanstack/react-query'
import { ordersService } from '../services/orders.service'

export function useOrder(id: string) {
  return useQuery({
    queryKey: ['vendor-order', id],
    queryFn: () => ordersService.getOrder(id),
    enabled: Boolean(id),
    refetchInterval: 30_000,
    retry: (count, error) => {
      const status = (error as { status?: number }).status
      return status === 403 || status === 404 ? false : count < 2
    },
  })
}
