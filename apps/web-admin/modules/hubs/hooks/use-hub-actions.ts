import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { hubsService } from '../services/hubs.service'

// Failures are shown inside the dialog that asked, so nothing typed is lost.
export function useUpdateHub() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; capacity: number } }) => hubsService.update(id, data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'hubs'] })
      toast.success('Hub updated')
    },
  })
}

export function useDeleteHub() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => hubsService.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'hubs'] })
      toast.success('Hub deleted')
    },
  })
}
