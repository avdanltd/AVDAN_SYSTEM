import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/mobile'

import { vendorService } from '@/modules/vendor/services/vendor.service'
import type { VendorDetail } from '@/modules/vendor/types'

/**
 * Opens or closes the store. The header pill shows what the SERVER last said: nothing changes on
 * screen until the request succeeds, and a failure refetches so the pill is reconciled to the
 * truth (never an optimistic flip that may be wrong). Shares the `vendor-profile` cache.
 */
export function useStoreToggle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (isOpen: boolean) => vendorService.setStoreOpen(isOpen),
    // Offline, fail right away instead of queueing: a queued "close" would fire silently whenever
    // the phone reconnected, long after the vendor forgot they asked.
    networkMode: 'always',
    onSuccess: (updated) => {
      queryClient.setQueryData<VendorDetail>(['vendor-profile'], (old) => (old ? { ...old, is_open: updated.is_open } : old))
      if (updated.is_open) toast.success('Store open', 'Customers can order again.')
      else toast.success('Store closed', 'Customers can’t place new orders until you reopen.')
    },
    onError: () => {
      toast.error('Couldn’t change your store status', 'Check your connection and try again.')
      void queryClient.invalidateQueries({ queryKey: ['vendor-profile'] })
    },
  })
}
