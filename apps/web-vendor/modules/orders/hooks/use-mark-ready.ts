import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { ordersService } from '../services/orders.service'
import { refreshOrderData } from './invalidate'

export function useMarkReady() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => ordersService.markReady(id),
    onSuccess: () => {
      refreshOrderData(queryClient)
      toast.success('Order marked ready for pickup.')
    },
    onError: (error: Error) => {
      refreshOrderData(queryClient)
      toast.error(error.message ?? 'Failed to update order')
    },
  })
}
