import { useLocalSearchParams } from 'expo-router'
import { CategoryProducts } from '@/modules/shop/components/category-products'

export default function CategoryProductsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>()
  return <CategoryProducts categoryId={id} name={name ?? 'Category'} />
}
