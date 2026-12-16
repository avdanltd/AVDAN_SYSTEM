import { useMutation, useQueryClient } from '@tanstack/react-query'
import { hubService } from '../services/hub.service'
import { toast } from '@avdan/ui'

interface QaPassPayload {
  orderId: string
  notes: string
}

export function useQaPass() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ orderId, notes }: QaPassPayload) => hubService.qaPass(orderId, notes),
    onSuccess: () => {
      toast.success('Inspection passed. The parcel waits for the rider to collect it.')
    },
    // The dialog shows the error and keeps the draft. Refetch either way: it usually means the
    // order has already moved on.
    onSettled: (_data, _err, { orderId }) => {
      void queryClient.invalidateQueries({ queryKey: ['hub-inbound'] })
      void queryClient.invalidateQueries({ queryKey: ['hub-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['attention'] })
      void queryClient.invalidateQueries({ queryKey: ['hub-order', orderId] })
    },
  })
}
