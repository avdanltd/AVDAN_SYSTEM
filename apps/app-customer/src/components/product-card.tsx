import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { formatVendorLocation } from '@avdan/types'
import { useRouter } from 'expo-router'
import { ImageOff, Plus, Star } from 'lucide-react-native'
import { Card, fonts, formatKobo, hasPriceRange, radius, spacing, toast, useTheme } from '@avdan/mobile'

import { useCartStore } from '@/modules/shop/store/cart.store'
import type { Product } from '@/modules/shop/types'

export function ProductCard({ product, width }: { product: Product; width?: number }) {
  const { colors } = useTheme()
  const router = useRouter()
  const add = useCartStore((s) => s.add)

  const soldOut = !product.available || product.stock_qty === 0
  const storeClosed = product.vendor_is_open === false
  const image = product.image_urls?.[0]

  const handleAdd = () => {
    // Footwear needs a size, which is picked on the product screen.
    if (product.sizes?.length || product.colors?.length) {
      router.push(`/products/${product.id}`)
      return
    }
    add(product)
    toast.success('Added to cart', product.name)
  }

  return (
    <Pressable
      onPress={() => router.push(`/products/${product.id}`)}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <Card style={styles.card}>
        <View style={styles.imageWrap}>
          {image ? (
            <Image source={{ uri: image }} resizeMethod="resize" style={styles.image} resizeMode="cover" />
          ) : (
            <View style={[styles.image, styles.imageEmpty, { backgroundColor: colors.muted }]}>
              <ImageOff size={22} color={colors.subtleForeground} />
            </View>
          )}
          {soldOut ? (
            <View style={[styles.soldOut, { backgroundColor: colors.overlay }]}>
              <Text style={styles.soldOutText}>Sold out</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.vendor, { color: colors.mutedForeground }]} numberOfLines={1}>
            {product.vendor_name}
          </Text>
          {/* Optional lines keep their height when empty so every card in a row is the same size. */}
          <Text style={[styles.vendor, styles.line, { color: colors.subtleForeground }]} numberOfLines={1}>
            {formatVendorLocation(product.vendor_city, product.vendor_state) ?? ''}
          </Text>

          <View style={[styles.ratingLine, styles.line]}>
            {(product.review_count ?? 0) > 0 ? (
              <>
                <Star size={11} color="#F59E0B" fill="#F59E0B" />
                <Text style={[styles.vendor, { color: colors.mutedForeground }]}>
                  {(product.rating ?? 0).toFixed(1)} ({product.review_count})
                </Text>
              </>
            ) : null}
          </View>

          <View style={styles.footer}>
            {/* Price and old price on their own lines, in a column that may shrink: on one
                unshrinkable line they pushed the + button off the card and wrapped unevenly. */}
            <View style={styles.prices}>
              <Text style={[styles.price, { color: colors.foreground }]} numberOfLines={1} adjustsFontSizeToFit>
                {hasPriceRange(product) ? 'From ' : ''}
                {formatKobo(product.price_kobo)}
              </Text>
              {/* Kept (empty) without a discount so every card is the same height. */}
              <Text style={[styles.was, { color: colors.mutedForeground }]} numberOfLines={1}>
                {product.compare_at_price_kobo ? (
                  <>
                    <Text style={styles.struck}>{formatKobo(product.compare_at_price_kobo)}</Text>
                    <Text style={{ fontWeight: '700', color: colors.success }}>
                      {' '}-{Math.round((1 - product.price_kobo / product.compare_at_price_kobo) * 100)}%
                    </Text>
                  </>
                ) : (
                  ' '
                )}
              </Text>
            </View>
            {!soldOut && !storeClosed ? (
              <Pressable
                onPress={handleAdd}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={product.sizes?.length || product.colors?.length ? `Choose options for ${product.name}` : `Add ${product.name} to cart`}
                style={({ pressed }) => [
                  styles.addBtn,
                  { backgroundColor: colors.primary },
                  pressed && styles.pressed,
                ]}
              >
                <Plus size={16} color={colors.primaryForeground} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  card: { padding: 0, overflow: 'hidden' },
  imageWrap: { width: '100%', aspectRatio: 1 },
  image: { width: '100%', height: '100%' },
  imageEmpty: { alignItems: 'center', justifyContent: 'center' },
  soldOut: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldOutText: { color: '#fff', fontFamily: fonts.sansSemiBold, fontSize: 13, letterSpacing: 0.4 },
  body: { padding: spacing.md, gap: 2 },
  // minHeight reserves 2 full lines (lineHeight × 2) regardless of actual title length, so a
  // short title doesn't shrink the card and break grid uniformity with its neighbours.
  name: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 19, minHeight: 38 },
  vendor: { fontFamily: fonts.sans, fontSize: 12 },
  line: { minHeight: 16 },
  ratingLine: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  prices: { flex: 1, minWidth: 0 },
  was: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16 },
  struck: { textDecorationLine: 'line-through' },
  price: { fontFamily: fonts.display, fontSize: 16 },
  addBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
