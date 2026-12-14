import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { catalogService, type UpdateStockPayload } from '@/modules/catalog/services/catalog.service'

export function useUpdateStock() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...stock }: { id: string } & UpdateStockPayload) => catalogService.updateStock(id, stock),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['vendor-catalog'] })
      toast.success('Stock updated')
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to update stock'),
  })
}

export function useUpdatePrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, price_kobo }: { id: string; price_kobo: number }) =>
      catalogService.updateProduct(id, { price_kobo }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['vendor-catalog'] })
      toast.success('Price sent to AVDAN for review')
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to update price'),
  })
}
