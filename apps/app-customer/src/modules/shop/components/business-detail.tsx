import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { formatVendorLocation } from '@avdan/types'
import { Box, Btn, EmptyBlock, Icon, Notice, Pill, ShimmerBlock, Toolbar, Txt, designLayout, useDesign } from '@avdan/mobile'

import { LoadFailed, useCardWidth, useGoBack } from '@/components/catalog'
import { ProductCard } from '@/components/product-card'
import { useBusiness, useProductPages } from '../hooks/use-shop'

const EDGE = designLayout.edge

/**
 * One brand, several branches. Each branch is its own store with its own stock, opening hours and
 * delivery fee, so shopping always happens at a branch: choose one below, or browse products from
 * all of them (each product says which branch it comes from).
 */
export function BusinessDetail({ slug }: { slug: string }) {
  const { t } = useDesign()
  const router = useRouter()
  const goBack = useGoBack()
  const w = useCardWidth()
  const { data: biz, isLoading, isError, refetch } = useBusiness(slug)
  const products = useProductPages({ businessSlug: slug, pageSize: 20 })

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Brand" onBack={goBack} />
        <View style={{ paddingHorizontal: EDGE, gap: 14 }} accessibilityLabel="Loading brand">
          <ShimmerBlock height={150} radius={18} />
          <ShimmerBlock height={20} width="50%" />
          <ShimmerBlock height={84} radius={18} />
        </View>
      </View>
    )
  }
  if (isError || !biz) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Brand" onBack={goBack} />
        {isError ? (
          <LoadFailed what="this brand" onRetry={() => void refetch()} />
        ) : (
          <EmptyBlock icon="store" title="Business not found" action="Go back" onAction={goBack} />
        )}
      </View>
    )
  }

  const initials = biz.name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x.charAt(0).toUpperCase())
    .join('')
  const places = Array.from(new Set(biz.branches.map((b) => b.state).filter((s): s is string => !!s)))

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Brand" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: t.faint }]}>
          <View style={[styles.avatar, { backgroundColor: t.bg }]}>
            {biz.logo_url ? (
              <Image source={{ uri: biz.logo_url }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityLabel={`${biz.name} logo`} />
            ) : (
              <Txt bold color="blue" style={{ fontSize: 17 }}>{initials}</Txt>
            )}
          </View>
          <Txt variant="section" accessibilityRole="header" style={{ textAlign: 'center' }}>{biz.name}</Txt>
          <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>
            {`${biz.branch_count} ${biz.branch_count === 1 ? 'branch' : 'branches'}${places.length ? ` in ${places.join(', ')}` : ''}`}
          </Txt>
          {biz.review_count > 0 ? (
            <View style={styles.inline}>
              <Icon name="star" size={14} color={t.gold} filled />
              <Txt variant="small" color="muted">{biz.rating.toFixed(1)} ({biz.review_count})</Txt>
            </View>
          ) : null}
          {biz.description ? <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>{biz.description}</Txt> : null}
        </View>

        <Txt variant="section" accessibilityRole="header">Choose a branch</Txt>
        <View style={{ gap: 12 }}>
          {biz.branches.map((b) => {
            const place = formatVendorLocation(b.city, b.state)
            const closed = b.is_open === false
            return (
              <Box key={b.id} onPress={() => router.push(`/store/${b.slug}`)} label={`${b.name}${place ? `, ${place}` : ''}, ${closed ? 'closed' : 'open'}. Shop this branch`}>
                <View style={styles.branch}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Txt variant="title" numberOfLines={2}>{b.name}</Txt>
                    {place ? <Txt variant="small" color="muted">{place}</Txt> : null}
                    <Txt variant="small" bold color="blue">Shop this branch</Txt>
                  </View>
                  <Pill label={closed ? 'Closed' : 'Open'} tone={closed ? 'danger' : 'ok'} />
                  <Icon name="right" size={17} color={t.ink} />
                </View>
              </Box>
            )
          })}
        </View>
        <Notice tone="info">Each branch has its own stock, opening hours and delivery fee.</Notice>

        <Txt variant="section" accessibilityRole="header">Products from all branches</Txt>
        {products.isLoading ? (
          <ShimmerBlock height={160} radius={17} />
        ) : products.isError ? (
          <LoadFailed what="products" onRetry={products.refetch} />
        ) : products.items.length === 0 ? (
          <Txt color="muted">These branches haven’t listed anything yet.</Txt>
        ) : (
          <View style={styles.grid}>
            {products.items.map((p) => (
              <ProductCard key={p.id} product={p} width={w} />
            ))}
          </View>
        )}
        {products.hasMore ? <Btn label="Show more products" variant="secondary" busy={products.loadingMore} onPress={products.loadMore} /> : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingBottom: 32, gap: 20 },
  hero: { borderRadius: 18, padding: 18, gap: 8, alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  branch: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 15 },
})
