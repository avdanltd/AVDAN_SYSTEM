import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { BlockTitle, EmptyBlock, SquareBtn, Toolbar, designLayout, useDesign } from '@avdan/mobile'

import { ProductGrid, useGoBack } from '@/components/catalog'
import { useCategories, useProductPages } from '../hooks/use-shop'
import type { ProductSort } from '../types'
import { FilterRail, FilterSheet, type FilterValue, type SortOption } from './location-filter'

const EDGE = designLayout.edge

const SORTS: SortOption[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Recommended' },
  { value: 'price_asc', label: 'Price low to high' },
  { value: 'price_desc', label: 'Price high to low' },
]

const VIEWS = {
  deals: { title: "Today's deals", sort: 'popular' as ProductSort, deal: true },
  best: { title: 'Best sellers', sort: 'popular' as ProductSort, deal: false },
  new: { title: 'New arrivals', sort: 'newest' as ProductSort, deal: false },
}

export function ProductsList() {
  const { view } = useLocalSearchParams<{ view?: string }>()
  const preset = view && view in VIEWS ? VIEWS[view as keyof typeof VIEWS] : undefined
  const { t } = useDesign()
  const router = useRouter()
  const goBack = useGoBack()
  const [filters, setFilters] = useState<FilterValue>({ sort: preset?.sort ?? 'newest' })
  const [open, setOpen] = useState(false)
  const { data: categories } = useCategories()
  const topLevel = useMemo(() => (categories ?? []).filter((c) => !c.parent_id), [categories])
  const near = filters.nearLat != null && filters.nearLng != null
  const sort = (near ? 'nearest' : (filters.sort ?? 'newest')) as ProductSort
  const list = useProductPages({
    sort,
    deal: preset?.deal,
    pageSize: 40,
    categoryId: filters.categoryId,
    state: filters.state,
    lga: filters.lga,
    nearLat: filters.nearLat,
    nearLng: filters.nearLng,
  })
  const active = Boolean(filters.state || filters.lga || near || filters.categoryId)
  const categoryName = topLevel.find((c) => c.id === filters.categoryId)?.name
  const sortLabel = SORTS.find((s) => s.value === filters.sort)?.label

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title={preset?.title ?? "Products"} onBack={goBack} right={<SquareBtn icon="search" label="Search" onPress={() => router.push('/search')} />} />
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
            <FilterRail
              value={filters}
              onChange={setFilters}
              onOpen={() => setOpen(true)}
              categoryName={categoryName}
              sortLabel={sortLabel}
              defaultSort="newest"
            />
            <View style={{ paddingHorizontal: EDGE }}>
              <BlockTitle
                title={active && !list.isLoading ? `${list.total} ${list.total === 1 ? 'match' : 'matches'}` : preset?.title ?? 'All products'}
                link="Sort and filter"
                onLink={() => setOpen(true)}
              />
            </View>
          </View>
        }
        empty={
          <EmptyBlock
            icon="box"
            title={active ? 'Nothing matches these filters' : 'No products yet'}
            text={active ? 'Try widening the location or removing a filter.' : 'Vendors haven’t listed anything yet. Check back soon.'}
            action={active ? 'Clear filters' : undefined}
            onAction={active ? () => setFilters({ sort: 'newest' }) : undefined}
          />
        }
      />
      <FilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        value={filters}
        onApply={setFilters}
        categories={topLevel}
        sortOptions={SORTS}
        defaultSort="newest"
        applyLabel="Show products"
      />
    </View>
  )
}
