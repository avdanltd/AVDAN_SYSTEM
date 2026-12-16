import { useQuery, useQueryClient } from '@tanstack/react-query'

import { vendorService } from '@/modules/vendor/services/vendor.service'

/** The latest message from AVDAN staff, which is the reason shown to a rejected store. */
export function useAdminNote(enabled: boolean) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['store-gate-admin-note'],
    enabled,
    queryFn: async () => {
      const rows = await vendorService.getMessages()
      void queryClient.invalidateQueries({ queryKey: ['attention'] })
      const fromAdmin = rows.filter((m) => m.sender_role === 'admin')
      return fromAdmin.length ? fromAdmin[fromAdmin.length - 1]!.body : null
    },
  })
}
