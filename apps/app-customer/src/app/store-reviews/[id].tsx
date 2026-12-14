import { ScrollView } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { spacing } from '@avdan/mobile'

import { ReviewsSection } from '@/modules/shop/components/reviews-section'

export default function StoreReviewsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
      <ReviewsSection target="vendor" id={id} title="Store reviews" />
    </ScrollView>
  )
}
