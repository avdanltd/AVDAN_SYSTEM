import { useRef, type ReactElement } from 'react'
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { Btn, EmptyBlock, Icon, ShimmerBlock, Txt, designLayout, useDesign } from '@avdan/mobile'

import { ProductCard } from '@/components/product-card'
import type { Product } from '@/modules/shop/types'

const EDGE = designLayout.edge
const COL_GAP = designLayout.columnGap
const ROW_GAP = designLayout.rowGap

/** Width of one product card in a two-column grid with the 18 edge margin and 12 gap. */
export function useCardWidth(): number {
  const { width } = useWindowDimensions()
  return Math.floor((width - EDGE * 2 - COL_GAP) / 2)
}

/** Back to wherever the screen was opened from; the Home tab when it was opened cold. */
export function useGoBack(): () => void {
  const router = useRouter()
  return () => {
    if (router.canGoBack()) router.back()
    else router.replace('/' as Href)
  }
}

export function ProductSkeletons({ count = 6 }: { count?: number }) {
  const w = useCardWidth()
  return (
    <View style={styles.skeletons} accessibilityLabel="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: w, gap: 8 }}>
          <ShimmerBlock height={w} radius={17} />
          <ShimmerBlock height={14} width="80%" />
          <ShimmerBlock height={14} width="50%" />
        </View>
      ))}
    </View>
  )
}

/** A short, retryable failure that keeps whatever is already on screen out of the way. */
export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <EmptyBlock
      icon="offline"
      tone="danger"
      title={`Couldn't load ${what}`}
      text="Check your connection and try again."
      action="Try again"
      onAction={onRetry}
    />
  )
}

export interface ProductGridProps {
  items: Product[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  hasMore: boolean
  loadingMore: boolean
  loadMore: () => void
  /** Content above the grid (chip rails, headings). */
  header?: ReactElement | null
  /** Shown when the query finished with nothing in it. */
  empty: ReactElement
  /** The word for what the list holds, for failure copy. */
  noun?: string
}

/**
 * Two-column product list: shimmer cards first, inline "loading more", an end-of-list note with
 * Back to top, and a retryable failure. The parent owns the header and the empty state.
 */
export function ProductGrid({ items, isLoading, isError, onRetry, hasMore, loadingMore, loadMore, header, empty, noun = 'products' }: ProductGridProps) {
  const { t } = useDesign()
  const w = useCardWidth()
  const ref = useRef<FlatList<Product>>(null)

  const footer: ReactElement | undefined = loadingMore ? (
    <View style={styles.more} accessibilityLiveRegion="polite">
      <Icon name="refresh" size={17} color={t.blue} />
      <Txt variant="small" bold color="blue">Loading more products</Txt>
    </View>
  ) : !hasMore && items.length > 8 ? (
    <View style={{ gap: 12, paddingTop: 6 }}>
      <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>You’ve seen all the products.</Txt>
      <Btn label="Back to top" variant="secondary" onPress={() => ref.current?.scrollToOffset({ offset: 0, animated: true })} />
    </View>
  ) : undefined

  return (
    <FlatList
      ref={ref}
      data={isLoading || isError ? [] : items}
      numColumns={2}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ paddingHorizontal: EDGE, paddingBottom: 32, gap: ROW_GAP }}
      columnWrapperStyle={{ gap: COL_GAP }}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={header ?? undefined}
      renderItem={({ item }) => <ProductCard product={item} width={w} />}
      onEndReached={loadMore}
      onEndReachedThreshold={0.6}
      ListFooterComponent={footer}
      ListEmptyComponent={isLoading ? <ProductSkeletons /> : isError ? <LoadFailed what={noun} onRetry={onRetry} /> : empty}
    />
  )
}

/** Two equal tabs under a header (Products / Stores in search). */
export function SubTabs({ tabs, active, onChange }: { tabs: { key: string; label: string }[]; active: string; onChange: (key: string) => void }) {
  const { t, touch } = useDesign()
  return (
    <View style={[styles.subtabs, { borderBottomColor: t.line }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const on = tab.key === active
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(tab.key)}
            style={[styles.subtab, { minHeight: Math.max(46, touch), borderBottomColor: on ? t.blue : 'transparent' }]}
          >
            <Txt bold style={{ color: on ? t.blue : t.muted, fontSize: 14 }}>{tab.label}</Txt>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  skeletons: { flexDirection: 'row', flexWrap: 'wrap', gap: ROW_GAP, columnGap: COL_GAP },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44 },
  subtabs: { flexDirection: 'row', borderBottomWidth: 1 },
  subtab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3 },
})
