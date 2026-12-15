import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { BlockTitle, Chip, EmptyBlock, SquareBtn, Toolbar, designLayout, useDesign } from '@avdan/mobile'

import { ProductGrid, useGoBack } from '@/components/catalog'
import { useCategories, useProductPages } from '../hooks/use-shop'
import type { ProductSort } from '../types'
import { FilterSheet, type FilterValue, type SortOption } from './location-filter'

const EDGE = designLayout.edge

const SORTS: SortOption[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Recommended' },
  { value: 'price_asc', label: 'Price low to high' },
  { value: 'price_desc', label: 'Price high to low' },
]

export function CategoryProducts({ categoryId, name }: { categoryId: string; name: string }) {
  const { t } = useDesign()
  const router = useRouter()
  const goBack = useGoBack()
  const { data: categories } = useCategories()
  // The rail belongs to the top-level category even when a sub-category was opened directly.
  const current = useMemo(() => (categories ?? []).find((c) => c.id === categoryId), [categories, categoryId])
  const parentId = current?.parent_id ?? categoryId
  const subs = useMemo(() => (categories ?? []).filter((c) => c.parent_id === parentId), [categories, parentId])
  const [chosen, setChosen] = useState<string>(categoryId)
  const [filters, setFilters] = useState<FilterValue>({ sort: 'newest' })
  const [open, setOpen] = useState(false)
  const near = filters.nearLat != null && filters.nearLng != null
  const sort = (near ? 'nearest' : (filters.sort ?? 'newest')) as ProductSort
  const list = useProductPages({
    categoryId: chosen,
    sort,
    pageSize: 40,
    state: filters.state,
    lga: filters.lga,
    nearLat: filters.nearLat,
    nearLng: filters.nearLng,
  })
  const allId = subs.length > 0 ? parentId : categoryId
  const title = (categories ?? []).find((c) => c.id === parentId)?.name ?? name

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title={title} onBack={goBack} right={<SquareBtn icon="search" label="Search" onPress={() => router.push('/search')} />} />
      <ProductGrid
        items={list.items}
        isLoading={list.isLoading}
        isError={list.isError}
        onRetry={list.refetch}
        hasMore={Boolean(list.hasMore)}
        loadingMore={list.loadingMore}
        loadMore={list.loadMore}
        header={
          <View style={{ gap: 4, marginHorizontal: -EDGE, paddingBottom: 6 }}>
            {subs.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                <Chip label="All products" selected={chosen === allId} onPress={() => setChosen(allId)} />
                {subs.map((c) => (
                  <Chip key={c.id} label={c.name} selected={chosen === c.id} onPress={() => setChosen(c.id)} />
                ))}
              </ScrollView>
            ) : null}
            <View style={{ paddingHorizontal: EDGE }}>
              <BlockTitle title="Products" link="Filters" onLink={() => setOpen(true)} />
            </View>
          </View>
        }
        empty={
          <EmptyBlock
            icon="book"
            title="No products in this category yet"
            text="Check back soon or explore other categories."
            action="Browse all products"
            onAction={() => router.push('/products')}
          />
        }
      />
      <FilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        value={filters}
        onApply={setFilters}
        sortOptions={SORTS}
        defaultSort="newest"
        applyLabel="Show products"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  rail: { gap: 8, paddingHorizontal: EDGE, paddingVertical: 2, alignItems: 'center' },
})
