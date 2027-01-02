import { useMutation, useQueryClient } from '@tanstack/react-query'
import { vendorsService } from '../services/vendors.service'
import { toast } from '@avdan/ui'

export function useUpdateVendorStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    // 'deleted' and 'restored' have their own endpoints; every other status is a plain change.
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason: string }) =>
      status === 'deleted'
        ? vendorsService.deleteVendor(id, reason)
        : status === 'restored'
          ? vendorsService.restoreVendor(id, reason)
          : vendorsService.updateStatus(id, status, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] })
      queryClient.invalidateQueries({ queryKey: ['admin-attention'] })
      queryClient.invalidateQueries({ queryKey: ['admin-vendor-counts'] })
      queryClient.invalidateQueries({ queryKey: ['admin-vendor-profile'] })
      toast.success('Vendor status updated successfully.')
    },
    onError: (err: Error) => {
      toast.error(err.message ?? 'Failed to update vendor status.')
    },
  })
}
