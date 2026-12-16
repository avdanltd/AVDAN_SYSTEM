import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { hubService } from '../services/hub.service'
import { actionErrorMessage } from '../lib/hub-errors'

const KEY = ['hub-receive']

export function useReceiveOrder() {
  const queryClient = useQueryClient()
  // One receive at a time, wherever its button is.
  const busy = useIsMutating({ mutationKey: KEY }) > 0

  const mutation = useMutation({
    mutationKey: KEY,
    mutationFn: (orderId: string) => hubService.receiveOrder(orderId),
    onSuccess: () => {
      toast.success('Parcel received, ready for quality inspection.')
    },
    onError: (err: Error) => {
      toast.error(actionErrorMessage(err))
    },
    // Also after an error: it usually means the order has already moved on.
    onSettled: (_data, _err, orderId) => {
      void queryClient.invalidateQueries({ queryKey: ['hub-inbound'] })
      void queryClient.invalidateQueries({ queryKey: ['hub-incoming'] })
      void queryClient.invalidateQueries({ queryKey: ['hub-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['attention'] })
      void queryClient.invalidateQueries({ queryKey: ['hub-order', orderId] })
    },
  })

  // Two clicks can land before the buttons re-render as disabled: ask the cache, not the render.
  const receive = (orderId: string) => {
    if (queryClient.isMutating({ mutationKey: KEY }) === 0) mutation.mutate(orderId)
  }

  return { receive, isPending: mutation.isPending, busy }
}
