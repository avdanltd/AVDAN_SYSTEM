import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon, Txt, designLayout, useDesign } from '@avdan/mobile'

import { categoryArtFor, categoryToneFor } from '@/modules/shop/content/home-content'
import type { Category } from '@/modules/shop/types'

const EDGE = designLayout.edge
export const CATEGORY_COLUMN_GAP = 10

/**
 * One category: the bundled picture on its pastel tile, or the grid icon when the category has
 * no picture. `grid` fills a third of the row (Categories screen); `rail` is the 76-wide chip
 * used in horizontal rails.
 */
export function CategoryTile({ category, variant = 'grid' }: { category: Category; variant?: 'grid' | 'rail' }) {
  const { t } = useDesign()
  const router = useRouter()
  const { width } = useWindowDimensions()
  const art = categoryArtFor(category.name)
  const tone = categoryToneFor(category.name) ?? t.faint
  const rail = variant === 'rail'
  const w = rail ? 76 : Math.floor((width - EDGE * 2 - CATEGORY_COLUMN_GAP * 2) / 3)
  const tile = rail ? 70 : w
  const h = rail ? 70 : 95
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={category.name}
      onPress={() => router.push(`/categories/${category.id}?name=${encodeURIComponent(category.name)}`)}
      style={[styles.cell, { width: w }]}
    >
      <View style={[styles.tile, { width: tile, height: h, backgroundColor: tone, borderRadius: rail ? 20 : 22 }]}>
        {art ? (
          <Image source={art} resizeMode="contain" style={{ width: rail ? 64 : 88, height: rail ? 64 : 88 }} />
        ) : (
          <Icon name="grid" size={rail ? 31 : 36} color={t.blue} />
        )}
      </View>
      <Txt bold numberOfLines={2} style={{ fontSize: rail ? 12.5 : 13.5, lineHeight: 17, textAlign: 'center' }}>
        {category.name}
      </Txt>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cell: { alignItems: 'center', gap: 7 },
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
