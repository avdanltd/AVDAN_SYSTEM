import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/mobile'

import { friendlyError, isCodeLocked } from '../lib/order-view'
import { riderService } from '../services/rider.service'
import type { RiderOrderAction } from '../types'

const COPY: Record<RiderOrderAction, { done: string; detail: string; failed: string }> = {
  pickup: { done: 'Pickup confirmed', detail: 'Head to the hub when you are ready.', failed: 'Could not confirm pickup' },
  transit: { done: 'Marked in transit', detail: 'Dispatch can see you are en route.', failed: 'Could not update order' },
  'arrived-at-hub': { done: 'Arrival confirmed', detail: 'The hub can now receive this order.', failed: 'Could not confirm arrival' },
  'confirm-pickup': { done: 'Pickup confirmed', detail: 'Head to the customer when you are ready.', failed: 'Could not confirm pickup' },
  deliver: { done: 'Delivery confirmed', detail: 'This order has moved to your history.', failed: 'Could not confirm delivery' },
  fail: { done: 'Failed delivery reported', detail: 'Dispatch has been notified.', failed: 'Could not report failure' },
}

function send(orderId: string, action: RiderOrderAction, code: string) {
  switch (action) {
    case 'pickup': return riderService.pickupOrder(orderId)
    case 'transit': return riderService.transitOrder(orderId)
    case 'arrived-at-hub': return riderService.arrivedAtHub(orderId)
    case 'confirm-pickup': return riderService.confirmPickupFromHub(orderId)
    case 'deliver': return riderService.deliverOrder(orderId, code)
    case 'fail': return riderService.failOrder(orderId)
  }
}

export function useOrderAction(orderId: string) {
  const queryClient = useQueryClient()
  const [codeError, setCodeError] = useState<string | null>(null)
  const [codeLocked, setCodeLocked] = useState(false)

  // A transition can move an order out of the active queue and into history, and delivery changes
  // the wallet. The mutation stays pending until the fresh order is back, so the old action button
  // can never be pressed twice.
  const refresh = () =>
    Promise.all(
      [['rider-orders'], ['rider-order-history'], ['rider-order', orderId], ['rider-wallet'], ['rider-wallet-entries']].map(
        (queryKey) => queryClient.invalidateQueries({ queryKey }),
      ),
    )

  const mutation = useMutation({
    mutationFn: ({ action, code }: { action: RiderOrderAction; code: string }) => send(orderId, action, code),
    onSuccess: async (_data, { action }) => {
      setCodeError(null)
      await refresh()
      const { done, detail } = COPY[action]
      if (action === 'fail') toast.info(done, detail)
      else toast.success(done, detail)
    },
    onError: (error: Error, { action }) => {
      const message = friendlyError(error)
      if (action === 'deliver') {
        if (isCodeLocked(error)) setCodeLocked(true)
        else setCodeError(message)
      }
      toast.error(COPY[action].failed, message)
      // The order may have moved or been reassigned under us.
      void refresh()
    },
  })

  return {
    execute: (action: RiderOrderAction, code = '') => {
      if (!mutation.isPending) mutation.mutate({ action, code })
    },
    isPending: mutation.isPending,
    pendingAction: mutation.isPending ? mutation.variables.action : null,
    codeError,
    codeLocked,
    clearCodeError: () => setCodeError(null),
  }
}
