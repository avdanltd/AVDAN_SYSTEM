import { useLocalSearchParams } from 'expo-router'
import { VendorDetail } from '@/modules/shop/components/vendor-detail'

export default function VendorDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  return <VendorDetail slug={slug} />
}
