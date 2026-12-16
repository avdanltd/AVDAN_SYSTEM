import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'
import { productsService, type ApproveBody } from '../services/products.service'

export function useReviewProduct() {
  const queryClient = useQueryClient()
  const onSettled = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-attention'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-product-counts'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-product-vendors'] })
    return queryClient.invalidateQueries({ queryKey: ['admin-products'] })
  }

  const approve = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApproveBody }) => productsService.approve(id, body),
    onSuccess: () => toast.success('Product approved and live at the price you set.'),
    onError: (err: Error) => toast.error(err.message ?? 'Failed to approve product.'),
    onSettled,
  })

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => productsService.reject(id, reason),
    onSuccess: () => toast.success('Product rejected. The vendor can see your reason.'),
    onError: (err: Error) => toast.error(err.message ?? 'Failed to reject product.'),
    onSettled,
  })

  const setCategory = useMutation({
    mutationFn: ({ id, categoryId }: { id: string; categoryId: string | null }) =>
      productsService.setCategory(id, categoryId),
    onSuccess: () => toast.success('Category updated.'),
    onError: (err: Error) => toast.error(err.message ?? 'Failed to change the category.'),
    onSettled,
  })

  return { approve, reject, setCategory }
}
