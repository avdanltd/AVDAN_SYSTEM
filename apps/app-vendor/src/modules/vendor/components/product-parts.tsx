import { useSyncExternalStore } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { onlineManager } from '@tanstack/react-query'
import { Icon, Pill, useDesign } from '@avdan/mobile'

import { hasSpecialFee, listingBadge, onPlatformDeal } from '../lib/product-status'
import type { Product } from '../types'

/** True while the device has a connection, as TanStack Query's NetInfo wiring reports it. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  )
}

export function ProductThumb({ product, size = 58 }: { product: Product; size?: number }) {
  const { t } = useDesign()
  const url = product.image_urls?.[0]
  return url ? (
    <Image
      source={{ uri: url }}
      resizeMethod="resize"
      accessibilityIgnoresInvertColors
      style={{ width: size, height: size, borderRadius: 12, backgroundColor: t.soft }}
    />
  ) : (
    <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="box" size={22} color={t.muted} />
    </View>
  )
}

/** Status badge plus the read-only deal and fee tags AVDAN manages. */
export function ProductPills({ product }: { product: Product }) {
  const badge = listingBadge(product)
  return (
    <View style={styles.pills}>
      <Pill label={badge.label} tone={badge.tone} />
      {onPlatformDeal(product) ? <Pill label="On platform deal" tone="other" /> : null}
      {hasSpecialFee(product) ? <Pill label="Delivery fee" tone="other" /> : null}
    </View>
  )
}

/** Per size (and colour) stock and price in one line, for products that have options. */
export function optionsLine(product: Product, money: (kobo: number) => string): string | null {
  const sizes = product.sizes ?? []
  if (sizes.length === 0) return null
  const coloured = (product.colors ?? []).length > 0
  return sizes
    .map((s) => {
      const left = coloured
        ? (product.colors ?? []).reduce((n, c) => n + (product.variant_stock?.[`${s}|${c}`] ?? 0), 0)
        : product.size_stock?.[s]
      const price = product.size_prices?.[s]
      return [s, price ? money(price) : null, left === undefined ? null : `${left} left`].filter(Boolean).join(' ')
    })
    .join(' · ')
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
})
