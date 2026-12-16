import { useMutation, useQueryClient } from '@tanstack/react-query'
import { hubService } from '../services/hub.service'
import { toast } from '@avdan/ui'

interface QaFailPayload {
  orderId: string
  notes: string
  evidence_urls: string[]
}

export function useQaFail() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ orderId, notes, evidence_urls }: QaFailPayload) =>
      hubService.qaFail(orderId, notes, evidence_urls),
    onSuccess: () => {
      toast.success('Failure recorded. Keep the parcel aside.')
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
