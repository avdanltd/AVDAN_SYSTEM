import { useMemo } from 'react'
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { Btn, EmptyBlock, ShimmerBlock, SquareBtn, Toolbar, Txt, useDesign } from '@avdan/mobile'

import { ProductCard } from '@/components/product-card'

import { useProductsByIds } from '../hooks/use-checkout'
import { cartCount, useCartStore } from '../store/cart.store'
import { useWishlistStore } from '../store/wishlist.store'

const EDGE = 18
const GAP = 12

/** Saved products, kept on this device. Tapping + on a card moves it to the cart (or opens its options). */
export function Wishlist() {
  const { t } = useDesign()
  const router = useRouter()
  const { width } = useWindowDimensions()
  const ids = useWishlistStore((s) => s.ids)
  const hydrated = useWishlistStore((s) => s.hydrated)
  const cartItems = useCartStore((s) => cartCount(s.lines))
  const { data, isLoading, isError, isFetching, refetch } = useProductsByIds(ids)
  const cardWidth = (width - EDGE * 2 - GAP) / 2

  // Newest saved first, and a card the customer just un-hearted disappears without a reload.
  const items = useMemo(() => {
    const order = new Map(ids.map((id, i) => [id, i]))
    return (data?.items ?? []).filter((p) => order.has(p.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  }, [data, ids])

  const toolbar = (
    <Toolbar
      title="Wishlist"
      onBack={() => router.back()}
      right={<SquareBtn icon="cart" label={cartItems > 0 ? `Cart, ${cartItems} items` : 'Cart'} dot={cartItems > 0} onPress={() => router.navigate('/cart')} />}
    />
  )

  let body
  if (!hydrated || (ids.length > 0 && isLoading)) {
    body = (
      <View style={{ paddingHorizontal: EDGE, gap: GAP, flexDirection: 'row', flexWrap: 'wrap' }} accessibilityLabel="Loading saved items">
        {[0, 1, 2, 3].map((n) => (
          <View key={n} style={{ width: cardWidth }}>
            <ShimmerBlock height={cardWidth + 90} radius={17} />
          </View>
        ))}
      </View>
    )
  } else if (ids.length === 0) {
    body = (
      <View style={styles.centered}>
        <EmptyBlock icon="heart" title="Your wishlist is empty" text="Tap the heart on a product to save it for later." action="Browse products" onAction={() => router.navigate('/products')} />
      </View>
    )
  } else if (isError && items.length === 0) {
    body = (
      <View style={styles.centered}>
        <EmptyBlock icon="offline" title="Couldn't load your saved items" text="Check your connection and try again." action="Try again" onAction={() => void refetch()} />
      </View>
    )
  } else {
    body = (
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ paddingHorizontal: EDGE, paddingBottom: 24, gap: 15 }}
        ListHeaderComponent={
          <View style={{ paddingBottom: 6, gap: 8 }}>
            <Txt variant="small" color="muted">{`${items.length} saved item${items.length === 1 ? '' : 's'} · Tap + to move an item to your cart.`}</Txt>
            {isError ? <Btn small variant="secondary" label="Some items could not refresh. Try again" onPress={() => void refetch()} /> : null}
          </View>
        }
        renderItem={({ item }) => <ProductCard product={item} width={cardWidth} />}
        refreshing={isFetching && !isLoading}
        onRefresh={() => void refetch()}
        ListEmptyComponent={
          <Txt color="muted">Your saved items are no longer available.</Txt>
        }
      />
    )
  }

  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      {toolbar}
      {body}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', paddingHorizontal: EDGE },
})
