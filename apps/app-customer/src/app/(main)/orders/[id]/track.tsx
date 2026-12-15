import { useLocalSearchParams } from 'expo-router'
import { OrderTracking } from '@/modules/shop/components/order-tracking'
import { SignInGate } from '@/modules/shop/components/sign-in-gate'

export default function OrderTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <SignInGate action="track this order">
      <OrderTracking orderId={id} />
    </SignInGate>
  )
}
