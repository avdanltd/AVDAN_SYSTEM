import { useLocalSearchParams } from 'expo-router'
import { VendorDetail } from '@/modules/shop/components/vendor-detail'

// A store opens above the tabs, like a product, so Back returns to wherever it was opened from.
export default function StoreScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  return <VendorDetail slug={slug} />
}
