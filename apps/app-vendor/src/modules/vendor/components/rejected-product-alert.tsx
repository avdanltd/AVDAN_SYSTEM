import { useRouter } from 'expo-router'
import { ProblemBanner } from '@avdan/mobile'

import { useAttention } from '../hooks/use-vendor'

/** "PRODUCT REJECTED": amber, unlike the red new-order bar. Opens the rejected products. */
export function RejectedProductAlert() {
  const router = useRouter()
  const { data } = useAttention()
  const count = data?.products ?? 0
  return (
    <ProblemBanner
      count={count}
      title={count > 1 ? `${count} products rejected` : 'Product rejected'}
      message="Not a new order. Tap to see why and fix it."
      clearOfStatusBar={!data?.orders}
      onPress={() => router.push({ pathname: '/catalog', params: { show: 'rejected' } })}
    />
  )
}
