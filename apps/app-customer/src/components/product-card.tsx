import { Image, Pressable, StyleSheet, View } from 'react-native'
import { formatVendorLocation } from '@avdan/types'
import { useRouter } from 'expo-router'
import { Icon, Money, Txt, formatKobo, hasPriceRange, toast, useDesign } from '@avdan/mobile'

import { useGuestGate } from '@/modules/shop/hooks/use-guest-gate'
import { useCartStore } from '@/modules/shop/store/cart.store'
import { useWishlistStore } from '@/modules/shop/store/wishlist.store'
import type { Product } from '@/modules/shop/types'

/** Stock is only called out when it is genuinely low. */
const LOW_STOCK = 12

export function ProductCard({ product, width }: { product: Product; width?: number }) {
  const { t } = useDesign()
  const router = useRouter()
  const gate = useGuestGate()
  const add = useCartStore((s) => s.add)
  const saved = useWishlistStore((s) => s.ids.includes(product.id))
  const toggleSaved = useWishlistStore((s) => s.toggle)

  const soldOut = !product.available || product.stock_qty === 0
  const storeClosed = product.vendor_is_open === false
  const image = product.image_urls?.[0]
  const needsOptions = !!(product.sizes?.length || product.colors?.length)
  const discount =
    product.compare_at_price_kobo && product.compare_at_price_kobo > product.price_kobo
      ? Math.round((1 - product.price_kobo / product.compare_at_price_kobo) * 100)
      : 0
  const location = formatVendorLocation(product.vendor_city, product.vendor_state)
  const open = () => router.push(`/products/${product.id}`)

  const handleAdd = () => {
    // Items with sizes or colours are configured on the product screen.
    if (needsOptions) {
      open()
      return
    }
    add(product)
    toast.success('Added to cart', product.name)
  }

  const handleSave = () =>
    gate({ title: 'Sign in to save this', text: 'Keep this item in your wishlist and find it on any device.' }, () => {
      const on = toggleSaved(product.id)
      toast.success(on ? 'Saved to wishlist' : 'Removed from wishlist', product.name)
    })

  return (
    <View style={[styles.card, { width, borderColor: t.line, backgroundColor: t.bg }]}>
      <View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${product.name}, ${formatKobo(product.price_kobo)}`} onPress={open}>
          <View style={[styles.photo, { backgroundColor: t.soft }]}>
            {image ? (
              <Image source={{ uri: image }} resizeMethod="resize" resizeMode="cover" style={StyleSheet.absoluteFill} />
            ) : (
              <View style={styles.noImage}><Icon name="box" size={26} color={t.muted} /></View>
            )}
            {soldOut ? (
              <View style={styles.soldOut}><Txt bold style={{ color: '#fff', fontSize: 13 }}>Sold out</Txt></View>
            ) : null}
          </View>
        </Pressable>
        {discount > 0 ? (
          <View style={[styles.discount, { backgroundColor: t.greenbg }]}>
            <Txt bold style={{ color: t.green, fontSize: 12, lineHeight: 15 }}>−{discount}%</Txt>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          accessibilityState={{ selected: saved }}
          onPress={handleSave}
          hitSlop={6}
          style={styles.heartHit}
        >
          <View style={styles.heart}><Icon name="heart" size={19} color={saved ? t.primary : '#18243b'} filled={saved} /></View>
        </Pressable>
      </View>

      <Pressable onPress={open} accessible={false} style={styles.body}>
        <Txt variant="body" bold numberOfLines={2} style={{ letterSpacing: -0.35, minHeight: 38 }}>{product.name}</Txt>
        <Txt variant="caption" color="muted" numberOfLines={1}>{product.vendor_name}</Txt>
        <Txt variant="caption" color="muted" numberOfLines={1} style={{ minHeight: 16 }}>{location ?? ' '}</Txt>
        <View style={styles.meta}>
          {storeClosed ? (
            <Txt variant="caption" bold color="red">Store closed</Txt>
          ) : !soldOut && product.stock_qty > 0 && product.stock_qty <= LOW_STOCK ? (
            <Txt variant="caption" bold color="red">{product.stock_qty} left</Txt>
          ) : (product.review_count ?? 0) > 0 ? (
            <>
              <Icon name="star" size={13} color={t.gold} filled />
              <Txt variant="caption" color="muted">{(product.rating ?? 0).toFixed(1)} ({product.review_count})</Txt>
            </>
          ) : (
            <Txt variant="caption" color="muted">No reviews yet</Txt>
          )}
        </View>
        <View style={styles.footer}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Money label={`${hasPriceRange(product) ? 'From ' : ''}${formatKobo(product.price_kobo)}`} size={16} />
            <View style={{ minHeight: 18 }}>
              {discount > 0 && product.compare_at_price_kobo ? <Money previous label={formatKobo(product.compare_at_price_kobo)} /> : null}
            </View>
          </View>
          {!soldOut && !storeClosed ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={needsOptions ? `Choose options for ${product.name}` : `Add ${product.name} to cart`}
              onPress={handleAdd}
              hitSlop={6}
              style={[styles.addBtn, { backgroundColor: t.primary }]}
            >
              <Icon name="plus" size={18} color="#fff" />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 17, overflow: 'hidden' },
  photo: { aspectRatio: 1, width: '100%', overflow: 'hidden' },
  noImage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  soldOut: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,9,30,0.45)' },
  discount: { position: 'absolute', left: 9, top: 9, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5 },
  heartHit: { position: 'absolute', top: 5, right: 5, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heart: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center' },
  body: { padding: 11, gap: 3, flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 3 },
  addBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
})
