import type { AdminProduct } from './types'

export const PRODUCT_STATUS_LABELS: Record<AdminProduct['approval_status'], string> = {
  PENDING: 'Pending approval',
  APPROVED: 'Live',
  REJECTED: 'Rejected',
}
