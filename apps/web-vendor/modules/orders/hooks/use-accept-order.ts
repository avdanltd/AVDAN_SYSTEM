import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { ordersService } from '../services/orders.service'
import { refreshOrderData } from './invalidate'

export function useAcceptOrder() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => ordersService.acceptOrder(id),
    onSuccess: () => {
      refreshOrderData(queryClient)
      toast.success('Order accepted. Start preparing.')
    },
    onError: (error: Error) => {
      // The order may already have moved (another tab, or the customer): show the truth.
      refreshOrderData(queryClient)
      toast.error(error.message ?? 'Failed to accept order')
    },
  })
}
