'use client'

import { ActionDialog } from '@avdan/ui'
import { useReviewProduct } from '../hooks/use-review-product'
import type { AdminProduct } from '../types'

export function RejectProductDialog({ product, onClose, onRejected }: {
  product: AdminProduct | null
  onClose: () => void
  onRejected?: () => void
}) {
  const { reject } = useReviewProduct()
  function close() {
    reject.reset()
    onClose()
  }
  return (
    <ActionDialog
      open={product !== null}
      onOpenChange={(open) => !open && close()}
      title="Reject product"
      description={
        product ? `${product.name} · ${product.vendor_name}. The vendor will see this reason and can edit and resubmit.` : undefined
      }
      reason={{ label: 'Reason', placeholder: 'At least 3 characters', minLength: 3 }}
      confirmLabel="Reject product"
      destructive
      loading={reject.isPending}
      error={reject.error?.message}
      onConfirm={({ reason }) => {
        if (!product) return
        reject.mutate(
          { id: product.id, reason },
          { onSuccess: () => { close(); onRejected?.() } },
        )
      }}
    />
  )
}
