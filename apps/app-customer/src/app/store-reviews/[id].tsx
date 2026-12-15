import { useLocalSearchParams } from 'expo-router'

import { StoreReviews } from '@/modules/shop/components/store-reviews'

export default function StoreReviewsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>()
  return <StoreReviews vendorId={id} name={name} />
}
