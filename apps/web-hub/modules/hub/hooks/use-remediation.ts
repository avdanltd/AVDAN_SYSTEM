import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { hubService } from '../services/hub.service'

export type RemediationStep = 'send-back' | 'replacement-received'

/** What happens to a parcel that failed inspection: it leaves for the vendor, then comes back. */
export function useRemediation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ orderId, step }: { orderId: string; step: RemediationStep }) =>
      step === 'send-back'
        ? hubService.sendBackToVendor(orderId)
        : hubService.replacementReceived(orderId),
    onSuccess: (_data, { step }) => {
      toast.success(
        step === 'send-back'
          ? 'Marked as sent back to the vendor'
          : 'Replacement received, ready for inspection',
      )
    },
    onError: (err: Error) => {
      toast.error(err.message ?? 'Failed to update the order')
    },
    // Also after an error: it usually means the order has already moved on.
    onSettled: (_data, _err, { orderId }) => {
      void queryClient.invalidateQueries({ queryKey: ['hub-inbound'] })
      void queryClient.invalidateQueries({ queryKey: ['hub-order', orderId] })
    },
  })
}
