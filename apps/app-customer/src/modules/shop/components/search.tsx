import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { BlockTitle, Chip, EmptyBlock, Notice, SearchBar, ShimmerBlock, SquareBtn, Txt, designLayout, useDesign } from '@avdan/mobile'

import { LoadFailed, SubTabs, useCardWidth } from '@/components/catalog'
import { CATEGORY_COLUMN_GAP, CategoryTile } from '@/components/category-tile'
import { ProductCard } from '@/components/product-card'
import { StoreRow } from '@/components/store-row'
import { useCategories, useSearch } from '../hooks/use-shop'
import type { Category } from '../types'
import { useRecentSearches } from '../store/recent-searches.store'

const EDGE = designLayout.edge
const DEBOUNCE_MS = 350
/** Search starts at two characters (handoff Search spec). */
const MIN_CHARS = 2

export function Search() {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const w = useCardWidth()
  const [input, setInput] = useState('')
  const [term, setTerm] = useState('')
  const [picked, setPicked] = useState<{ term: string; tab: 'products' | 'stores' } | null>(null)
  const recent = useRecentSearches((s) => s.terms)
  const addRecent = useRecentSearches((s) => s.add)
  const clearRecent = useRecentSearches((s) => s.clear)
  const hydrateRecent = useRecentSearches((s) => s.hydrate)
  const { data: categories } = useCategories()
  const topLevel = useMemo(() => (categories ?? []).filter((c) => !c.parent_id), [categories])

  useEffect(() => {
    void hydrateRecent()
  }, [hydrateRecent])

  // Wait for a pause in typing before calling the API; the box itself stays instant. React Query
  // keys on the settled term, so a slow answer for an old term can never replace a newer one.
  useEffect(() => {
    const id = setTimeout(() => setTerm(input.trim()), DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [input])

  const typed = input.trim()
  const ready = term.length >= MIN_CHARS && typed.length >= MIN_CHARS
  const { data, isLoading, isFetching, isError, refetch } = useSearch(ready ? term : '')
  const products = useMemo(() => data?.products ?? [], [data])
  const vendors = useMemo(() => data?.vendors ?? [], [data])
  const hasResults = products.length > 0 || vendors.length > 0

  // A term that found something is worth remembering.
  useEffect(() => {
    if (ready && data && (data.products.length > 0 || data.vendors.length > 0)) addRecent(term)
  }, [ready, data, term, addRecent])

  const tab = picked && picked.term === term ? picked.tab : products.length > 0 || vendors.length === 0 ? 'products' : 'stores'
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'))
  // Skeleton from the first keystroke past the minimum until the settled term has answered.
  const waiting = typed.length >= MIN_CHARS && (term !== typed || isLoading || (isFetching && !data))

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.top, { paddingTop: insets.top + 3 }]}>
        <SquareBtn icon="left" label="Back" size={25} onPress={back} />
        <View style={{ flex: 1 }}>
          <SearchBar
            value={input}
            onChangeText={setInput}
            placeholder="Search products and stores"
            autoFocus
            onSubmit={() => {
              setTerm(typed)
              addRecent(typed)
            }}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        {typed.length === 0 ? (
          <>
            {recent.length > 0 ? (
              <View>
                <BlockTitle title="Recent searches" link="Clear" onLink={clearRecent} />
                <View style={styles.wrap}>
                  {recent.map((r) => (
                    <Chip key={r} label={r} onPress={() => setInput(r)} />
                  ))}
                </View>
              </View>
            ) : (
              <Txt color="muted">Search for a product, a brand or a store.</Txt>
            )}
            <Browse categories={topLevel} onAll={() => router.push('/categories')} />
          </>
        ) : typed.length < MIN_CHARS ? (
          <>
            <Notice tone="info">Type one more character to start searching.</Notice>
            <Browse categories={topLevel} onAll={() => router.push('/categories')} />
          </>
        ) : waiting ? (
          <View style={styles.grid} accessibilityLabel="Searching">
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={{ width: w, gap: 8 }}>
                <ShimmerBlock height={w} radius={17} />
                <ShimmerBlock height={14} width="80%" />
              </View>
            ))}
          </View>
        ) : isError ? (
          <LoadFailed what="results" onRetry={() => void refetch()} />
        ) : !ready ? null : !hasResults ? (
          <EmptyBlock
            icon="search"
            title={`No results for “${term}”`}
            text="Try a shorter term or browse a category."
            action="Browse categories"
            onAction={() => router.push('/categories')}
          />
        ) : (
          <>
            <View style={{ marginHorizontal: -EDGE }}>
              <SubTabs
                tabs={[
                  { key: 'products', label: `Products (${products.length})` },
                  { key: 'stores', label: `Stores (${vendors.length})` },
                ]}
                active={tab}
                onChange={(key) => setPicked({ term, tab: key === 'stores' ? 'stores' : 'products' })}
              />
            </View>
            {tab === 'products' ? (
              products.length === 0 ? (
                <EmptyBlock icon="search" title="No products found" text="Stores matched your search. Check the Stores tab." />
              ) : (
                <View style={styles.grid}>
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} width={w} />
                  ))}
                </View>
              )
            ) : vendors.length === 0 ? (
              <EmptyBlock icon="store" title="No stores found" text="Products matched your search. Check the Products tab." />
            ) : (
              <View style={{ gap: 12 }}>
                {vendors.map((v) => (
                  <StoreRow key={v.id} vendor={v} />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  )
}

function Browse({ categories, onAll }: { categories: Category[]; onAll: () => void }) {
  if (categories.length === 0) return null
  return (
    <View>
      <BlockTitle title="Categories" link="See all" onLink={onAll} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {categories.map((c) => (
          <CategoryTile key={c.id} category={c} variant="rail" />
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 5, paddingRight: EDGE, paddingBottom: 10 },
  body: { paddingHorizontal: EDGE, paddingBottom: 32, gap: 20 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15, columnGap: 12 },
  rail: { gap: CATEGORY_COLUMN_GAP, paddingRight: EDGE },
})
