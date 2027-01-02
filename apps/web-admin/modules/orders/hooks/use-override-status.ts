import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ordersService } from '../services/orders.service'
import { toast } from '@avdan/ui'

export function useOverrideStatus(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ status, reason, proof }: { status: string; reason: string; proof?: { delivery_code?: string; proof_url?: string } }) =>
      ordersService.overrideStatus(orderId, status, reason, proof),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      queryClient.invalidateQueries({ queryKey: ['admin-order', orderId] })
      toast.success('Order status updated.')
    },
    onError: (err: Error) => {
      toast.error(err.message ?? 'Failed to override order status.')
    },
  })
}
