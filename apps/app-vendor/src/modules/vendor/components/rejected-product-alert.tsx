import { useRouter } from 'expo-router'
import { StatusBanner } from '@avdan/mobile'

import { useAttention } from '../hooks/use-vendor'

/**
 * Amber, once per rejection, and deliberately unlike the red new-order card: it is not an order.
 * Opens the catalog filtered to rejected products, where each one shows AVDAN's reason.
 */
export function RejectedProductAlert({ compact = false, inset = false }: { compact?: boolean; inset?: boolean }) {
  const router = useRouter()
  const { data } = useAttention()
  const count = data?.products ?? 0
  if (count <= 0) return null
  const title = count > 1 ? `${count} products rejected` : 'Product rejected'
  const open = () => router.push({ pathname: '/catalog', params: { show: 'rejected' } })
  return (
    <StatusBanner
      tone="warn"
      compact={compact}
      inset={inset}
      title={title}
      text="Not a new order. Tap to see why and fix it."
      action="View rejected"
      onAction={open}
      onPress={compact ? open : undefined}
      accessibilityLabel={`${title}. Open rejected products.`}
    />
  )
}
