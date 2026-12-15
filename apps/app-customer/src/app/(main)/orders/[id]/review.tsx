import { useLocalSearchParams } from 'expo-router'
import { OrderReview } from '@/modules/shop/components/order-review'
import { SignInGate } from '@/modules/shop/components/sign-in-gate'

export default function OrderReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <SignInGate action="review this order">
      <OrderReview orderId={id} />
    </SignInGate>
  )
}
