import { useState } from 'react'
import { FlatList, Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { formatVendorLocation } from '@avdan/types'
import {
  ActionBar,
  Box,
  Btn,
  EmptyBlock,
  Icon,
  LinkBtn,
  Money,
  Notice,
  Pill,
  ShimmerBlock,
  SquareBtn,
  Stepper,
  Toolbar,
  Txt,
  formatKobo,
  hasPriceRange,
  missingChoice,
  toast,
  unitsLeft,
  useDesign,
} from '@avdan/mobile'

import { ProductCard } from '@/components/product-card'

import { useGuestGate } from '../hooks/use-guest-gate'
import { useProduct, useProducts } from '../hooks/use-shop'
import { lineKey, useCartStore } from '../store/cart.store'
import { useWishlistStore } from '../store/wishlist.store'
import { OptionRails } from './option-pickers'
import { ProductReviews } from './product-reviews'

/** Stock is only called out when it is genuinely low. */
const LOW_STOCK = 12
const EDGE = 18

/** Other products from the same store, two across. Fetched only once the product itself is known. */
function MoreFromStore({ vendorId, excludeId, width }: { vendorId: string; excludeId: string; width: number }) {
  const { data } = useProducts({ vendorId, pageSize: 6 })
  const related = (data?.items ?? []).filter((p) => p.id !== excludeId).slice(0, 4)
  if (related.length === 0) return null
  const cardWidth = (width - EDGE * 2 - 12) / 2
  return (
    <View style={{ gap: 10 }}>
      <Txt variant="section" accessibilityRole="header">More from this store</Txt>
      <View style={styles.grid}>
        {related.map((p) => (
          <ProductCard key={p.id} product={p} width={cardWidth} />
        ))}
      </View>
    </View>
  )
}

export function ProductDetail({ productId }: { productId: string }) {
  const { t } = useDesign()
  const router = useRouter()
  const { width } = useWindowDimensions()
  const gate = useGuestGate()
  const { data: product, isLoading, isError, refetch } = useProduct(productId)
  const add = useCartStore((s) => s.add)
  const lines = useCartStore((s) => s.lines)
  const saved = useWishlistStore((s) => s.ids.includes(productId))
  const toggleSaved = useWishlistStore((s) => s.toggle)
  const [quantity, setQuantity] = useState(1)
  const [imageIndex, setImageIndex] = useState(0)
  const [pickedSize, setPickedSize] = useState<string | null>(null)
  const [pickedColor, setPickedColor] = useState<string | null>(null)
  const [choiceMissing, setChoiceMissing] = useState(false)

  const toolbar = (heart: boolean) => (
    <Toolbar
      title="Product"
      onBack={() => router.back()}
      right={
        heart ? (
          <SquareBtn
            icon="heart"
            filled={saved}
            color={saved ? t.primary : t.ink}
            label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            onPress={() =>
              gate({ title: 'Sign in to save this', text: 'Keep this item in your wishlist and find it on any device.' }, () => {
                const on = toggleSaved(productId)
                toast.success(on ? 'Saved to wishlist' : 'Removed from wishlist', product?.name)
              })
            }
          />
        ) : null
      }
    />
  )

  if (isLoading) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        {toolbar(false)}
        <View style={{ gap: 12 }} accessibilityLabel="Loading product">
          <ShimmerBlock height={width} radius={0} />
          <View style={{ paddingHorizontal: EDGE, gap: 10 }}>
            <ShimmerBlock height={14} width="30%" />
            <ShimmerBlock height={28} width="75%" />
            <ShimmerBlock height={22} width="40%" />
            <ShimmerBlock height={70} />
          </View>
        </View>
      </View>
    )
  }

  if (isError || !product) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        {toolbar(false)}
        <View style={styles.centered}>
          <EmptyBlock
            icon="offline"
            title={isError ? "Couldn't load this product" : 'Product unavailable'}
            text={isError ? 'Check your connection and try again.' : 'It may have been removed by the seller.'}
            action={isError ? 'Try again' : 'Go back'}
            onAction={isError ? () => void refetch() : () => router.back()}
          />
          {isError ? <LinkBtn label="Go back" onPress={() => router.back()} /> : null}
        </View>
      </View>
    )
  }

  const soldOut = !product.available || product.stock_qty === 0
  const storeClosed = product.vendor_is_open === false
  const images = product.image_urls ?? []
  const sizes = product.sizes ?? []
  const colours = product.colors ?? []
  const size = pickedSize && sizes.includes(pickedSize) ? pickedSize : null
  const color = pickedColor && colours.includes(pickedColor) ? pickedColor : null

  // Stock for the exact choice; before a choice is made, every option counts.
  const available = unitsLeft(product, size, color) ?? product.stock_qty
  const choiceSoldOut = (sizes.length > 0 || colours.length > 0) && available === 0 && !soldOut
  const optionPrice = size ? product.size_prices?.[size] : undefined
  const unitPrice = optionPrice?.price_kobo ?? product.price_kobo
  const unitCompareAt = optionPrice ? optionPrice.compare_at_price_kobo : product.compare_at_price_kobo
  const discount = unitCompareAt && unitCompareAt > unitPrice ? Math.round((1 - unitPrice / unitCompareAt) * 100) : 0

  const held = lines.find((l) => lineKey(l) === lineKey({ productId: product.id, size, color }))?.quantity ?? 0
  const room = Math.max(available - held, 0)
  const atLimit = !soldOut && !choiceSoldOut && room === 0
  const max = Math.max(room, 1)
  const wanted = Math.min(quantity, max)

  const unavailable = soldOut || storeClosed || choiceSoldOut || atLimit
  const location = formatVendorLocation(product.vendor_city, product.vendor_state)

  const handleAdd = () => {
    const missing = missingChoice(product, size, color)
    if (missing) {
      setChoiceMissing(true)
      toast.error(missing)
      return
    }
    const count = Math.min(wanted, room)
    if (count <= 0) return
    add(product, count, size, color)
    const chosen = [size, color].filter(Boolean).join(', ')
    toast.success('Added to cart', `${count} × ${product.name}${chosen ? ` (${chosen})` : ''}`)
    // Back down to the tabs, on the cart, rather than opening a second copy of them on top.
    router.dismissTo('/cart')
  }

  const stock = soldOut
    ? { label: 'Sold out', tone: 'danger' as const }
    : storeClosed
      ? { label: 'Store closed', tone: 'danger' as const }
      : available > 0 && available <= LOW_STOCK
        ? { label: `Only ${available} left`, tone: 'warn' as const }
        : { label: 'In stock', tone: 'ok' as const }

  const buttonLabel = storeClosed ? 'Store closed' : soldOut || choiceSoldOut ? 'Unavailable' : atLimit ? 'Limit reached' : 'Add to cart'

  const photoSize = width
  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      {toolbar(true)}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {images.length > 0 ? (
          <View style={{ backgroundColor: t.soft }}>
            <FlatList
              data={images}
              keyExtractor={(uri) => uri}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setImageIndex(Math.round(e.nativeEvent.contentOffset.x / photoSize))}
              renderItem={({ item }) => (
                <Image
                  source={{ uri: item }}
                  resizeMethod="resize"
                  resizeMode="cover"
                  accessibilityLabel={`${product.name} photo`}
                  style={{ width: photoSize, height: photoSize }}
                />
              )}
            />
            {discount > 0 ? (
              <View style={[styles.discount, { backgroundColor: t.greenbg }]}>
                <Txt bold style={{ color: t.green, fontSize: 12, lineHeight: 15 }}>{`−${discount}%`}</Txt>
              </View>
            ) : null}
            {images.length > 1 ? (
              <View style={styles.pips} accessible accessibilityLabel={`Photo ${imageIndex + 1} of ${images.length}`}>
                {images.map((uri, i) => (
                  <View key={uri} style={[styles.pip, { backgroundColor: i === imageIndex ? t.primary : '#ffffffcc', width: i === imageIndex ? 18 : 7 }]} />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={[styles.noPhoto, { height: photoSize * 0.7, backgroundColor: t.soft }]}>
            <Icon name="box" size={40} color={t.muted} />
          </View>
        )}

        <View style={{ paddingHorizontal: EDGE, paddingTop: 16, gap: 18 }}>
          <View style={{ gap: 6 }}>
            {product.category_name ? <Txt variant="small" bold color="blue">{product.category_name}</Txt> : null}
            <Txt variant="hero" accessibilityRole="header">{product.name}</Txt>
            <View style={styles.priceRow}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexShrink: 1 }}>
                <Money size={24} label={`${hasPriceRange(product) && !size ? 'From ' : ''}${formatKobo(unitPrice)}`} />
                {unitCompareAt && unitCompareAt > unitPrice ? <Money previous label={formatKobo(unitCompareAt)} /> : null}
              </View>
              <Pill label={stock.label} tone={stock.tone} />
            </View>
            {(product.review_count ?? 0) > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="star" size={14} color={t.gold} filled />
                <Txt variant="small" color="muted">{`${(product.rating ?? 0).toFixed(1)} (${product.review_count})`}</Txt>
              </View>
            ) : null}
          </View>

          {storeClosed ? <Notice tone="danger" icon="info">This store is closed and cannot take orders.</Notice> : null}
          {choiceSoldOut ? (
            <Notice tone="danger" icon="info">
              {`${[color, size].filter(Boolean).join(' in ') || 'This choice'} is sold out. Choose another option.`}
            </Notice>
          ) : null}
          {atLimit ? (
            <Notice icon="info">{`You've reached the limit of ${available} in your cart for this item.`}</Notice>
          ) : null}

          {sizes.length > 0 || colours.length > 0 ? (
            <OptionRails
              product={product}
              size={size}
              color={color}
              onSize={setPickedSize}
              onColor={setPickedColor}
              highlight={choiceMissing}
            />
          ) : null}

          <Box onPress={() => router.push(`/store/${product.vendor_slug}`)} label={`Sold by ${product.vendor_name}`} style={styles.storeRow}>
            <View style={[styles.storeIcon, { backgroundColor: t.faint }]}>
              <Icon name="store" size={20} color={t.blue} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Txt variant="caption" color="muted">Sold by</Txt>
              <Txt bold numberOfLines={1}>{product.vendor_name}</Txt>
              {location ? <Txt variant="caption" color="muted" numberOfLines={1}>{location}</Txt> : null}
            </View>
            <Icon name="right" size={17} color={t.muted} />
          </Box>

          {product.description ? (
            <View style={{ gap: 6 }}>
              <Txt variant="title" accessibilityRole="header">Description</Txt>
              <Txt color="muted">{product.description}</Txt>
            </View>
          ) : null}

          <View style={{ gap: 10 }}>
            <Txt variant="title" accessibilityRole="header">Customer reviews</Txt>
            <ProductReviews productId={product.id} />
          </View>

          <MoreFromStore vendorId={product.vendor_id} excludeId={product.id} width={width} />
        </View>
      </ScrollView>

      <ActionBar>
        <View style={styles.bar}>
          {!unavailable ? <Stepper item={product.name} value={wanted} max={max} onChange={setQuantity} /> : null}
          <Btn label={buttonLabel} disabled={unavailable} onPress={handleAdd} icon={unavailable ? undefined : 'cart'} style={{ flex: 1 }} />
        </View>
      </ActionBar>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: EDGE },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  discount: { position: 'absolute', left: 14, top: 14, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 5 },
  pips: { position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  pip: { height: 7, borderRadius: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  storeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  storeIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})
