import { useMemo, useState } from 'react'
import { Image, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { formatVendorLocation } from '@avdan/types'
import { Btn, EmptyBlock, Icon, Notice, Pill, ShimmerBlock, SquareBtn, Toolbar, Txt, designLayout, toast, useDesign } from '@avdan/mobile'

import { LoadFailed, useCardWidth, useGoBack } from '@/components/catalog'
import { ProductCard } from '@/components/product-card'
import { UnfollowSheet } from '@/components/unfollow-sheet'
import { BANNER_ART } from '../content/home-content'
import { useGuestGate } from '../hooks/use-guest-gate'
import { useVendor } from '../hooks/use-shop'
import { useFollowingStore } from '../store/following.store'

const EDGE = designLayout.edge
const FIRST_PAGE = 8
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://avdanstore.com'

type Banner = keyof typeof BANNER_ART

/** The cover picture follows what the store mostly sells; a store with nothing listed gets a plain tint. */
function coverFor(categoryNames: (string | null)[]): Banner | null {
  const counts = new Map<Banner, number>()
  for (const raw of categoryNames) {
    const n = (raw ?? '').toLowerCase()
    const key: Banner | null = n.includes('fashion') || n.includes('cloth') || n.includes('beauty') || n.includes('cosmetic')
      ? 'fashion'
      : n.includes('electronic') || n.includes('appliance')
        ? 'electronics'
        : n.includes('furniture')
          ? 'furniture'
          : n.includes('food') || n.includes('grocer')
            ? 'pantry'
            : n.includes('academic') || n.includes('office') || n.includes('book') || n.includes('stationer')
              ? 'study'
              : null
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  let best: Banner | null = null
  let top = 0
  counts.forEach((c, k) => {
    if (c > top) {
      top = c
      best = k
    }
  })
  return best
}

export function VendorDetail({ slug }: { slug: string }) {
  const { t } = useDesign()
  const router = useRouter()
  const goBack = useGoBack()
  const gate = useGuestGate()
  const w = useCardWidth()
  const { data: vendor, isLoading, isError, refetch } = useVendor(slug)
  const following = useFollowingStore((s) => (vendor ? s.ids.includes(vendor.id) : false))
  const toggleFollow = useFollowingStore((s) => s.toggle)
  const [showAll, setShowAll] = useState(false)
  const [unfollow, setUnfollow] = useState(false)

  const products = useMemo(
    () =>
      (vendor?.products ?? []).map((p) => ({
        ...p,
        category_id: null,
        vendor_id: vendor?.id ?? '',
        vendor_name: vendor?.name ?? '',
        vendor_slug: vendor?.slug ?? '',
        vendor_city: vendor?.city,
        vendor_state: vendor?.state,
        created_at: '',
        vendor_is_open: vendor?.is_open,
      })),
    [vendor],
  )
  const cover = useMemo(() => coverFor((vendor?.products ?? []).map((p) => p.category_name)), [vendor])

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Store" onBack={goBack} />
        <View style={{ paddingHorizontal: EDGE, gap: 14 }} accessibilityLabel="Loading store">
          <ShimmerBlock height={128} radius={18} />
          <ShimmerBlock height={26} width="60%" />
          <ShimmerBlock height={16} width="40%" />
          <ShimmerBlock height={16} />
        </View>
      </View>
    )
  }

  if (isError || !vendor) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Store" onBack={goBack} />
        {isError ? (
          <LoadFailed what="this store" onRetry={() => void refetch()} />
        ) : (
          <EmptyBlock icon="store" title="Store not found" text="This store may have moved or closed." action="Go back" onAction={goBack} />
        )}
      </View>
    )
  }

  const place = formatVendorLocation(vendor.city, vendor.state)
  const closed = vendor.is_open === false
  const reviewed = (vendor.review_count ?? 0) > 0
  const initials = vendor.name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x.charAt(0).toUpperCase())
    .join('')
  const shown = showAll ? products : products.slice(0, FIRST_PAGE)

  const onFollow = () =>
    gate({ title: 'Sign in to follow this store', text: 'Find your favourite stores and see their new arrivals in one place.' }, () => {
      toggleFollow(vendor.id)
      toast.success('Following', vendor.name)
    })

  const share = () => {
    Share.share({ message: `${vendor.name} on AVDAN: ${WEB_URL}/vendors/${vendor.slug}` }).catch(() => {
      toast.error('Could not open sharing', 'Please try again.')
    })
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Store" onBack={goBack} right={<SquareBtn icon="share" label={`Share ${vendor.name}`} onPress={share} />} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={[styles.cover, { backgroundColor: t.faint }]}>
          <View style={styles.coverClip}>
            {cover ? <Image source={BANNER_ART[cover]} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}
          </View>
          <View style={[styles.avatar, { borderColor: t.bg, backgroundColor: t.faint }]}>
            {vendor.logo_url ? (
              <Image source={{ uri: vendor.logo_url }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityLabel={`${vendor.name} logo`} />
            ) : (
              <Txt bold color="blue" style={{ fontSize: 22 }}>{initials}</Txt>
            )}
          </View>
        </View>

        <View style={{ gap: 8, marginTop: 26 }}>
          <View style={styles.nameRow}>
            <Txt variant="section" accessibilityRole="header" style={{ flex: 1 }}>{vendor.name}</Txt>
            {vendor.status === 'active' ? <Pill label={closed ? 'Closed' : 'Open'} tone={closed ? 'danger' : 'ok'} /> : null}
          </View>
          {place ? (
            <View style={styles.inline}>
              <Icon name="pin" size={15} color={t.muted} />
              <Txt variant="small" color="muted" style={{ flex: 1 }}>{place}</Txt>
            </View>
          ) : null}
          {vendor.description ? <Txt variant="small" color="muted">{vendor.description}</Txt> : null}
        </View>

        {closed ? <Notice tone="danger" icon="info">This store is closed right now. You can browse, but new orders aren’t being taken.</Notice> : null}

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={reviewed ? `Rated ${vendor.rating.toFixed(1)} from ${vendor.review_count} reviews. See store reviews` : 'No reviews yet. Store reviews'}
            onPress={() => router.push(`/store-reviews/${vendor.id}?name=${encodeURIComponent(vendor.name)}`)}
            style={[styles.rating, { minHeight: 44 }]}
          >
            <Icon name="star" size={17} color={t.gold} filled />
            <Txt bold color="blue" numberOfLines={1} style={{ flexShrink: 1 }}>
              {reviewed ? `${vendor.rating.toFixed(1)} (${vendor.review_count})` : 'No reviews yet'}
            </Txt>
            <Icon name="right" size={15} color={t.blue} />
          </Pressable>
          {following ? (
            <Btn label="Following" variant="secondary" small onPress={() => setUnfollow(true)} />
          ) : (
            <Btn label="+ Follow" small onPress={onFollow} />
          )}
        </View>

        <Txt variant="section" accessibilityRole="header">Products</Txt>
        {products.length === 0 ? (
          <EmptyBlock icon="store" title="No products yet" text={following ? 'You’ll find this store in Followed stores when products arrive.' : 'Follow this store to find it again when products arrive.'} />
        ) : (
          <>
            <View style={styles.grid}>
              {shown.map((p) => (
                <ProductCard key={p.id} product={p} width={w} />
              ))}
            </View>
            {!showAll && products.length > FIRST_PAGE ? (
              <Btn label={`Show more (${products.length - FIRST_PAGE})`} variant="secondary" onPress={() => setShowAll(true)} />
            ) : null}
          </>
        )}
      </ScrollView>
      <UnfollowSheet store={unfollow ? { id: vendor.id, name: vendor.name } : null} onClose={() => setUnfollow(false)} />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingBottom: 32, gap: 20 },
  cover: { height: 128, borderRadius: 18 },
  coverClip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 18, overflow: 'hidden' },
  avatar: { position: 'absolute', left: 14, bottom: -26, width: 68, height: 68, borderRadius: 21, borderWidth: 4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 15 },
})
