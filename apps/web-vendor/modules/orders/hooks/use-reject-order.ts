import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { ordersService } from '../services/orders.service'
import { refreshOrderData } from './invalidate'

export function useRejectOrder() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => ordersService.rejectOrder(id, reason),
    onSuccess: () => {
      refreshOrderData(queryClient)
      toast.success('Order rejected')
    },
    onError: (error: Error) => {
      // Keep the dialog (and its note) open; the caller closes it only on success.
      toast.error(error.message ?? 'Failed to reject order')
    },
  })
}
