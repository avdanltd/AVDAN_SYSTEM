import { useMemo, useState } from 'react'
import {
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  AvdanStackedLogo,
  BlockTitle,
  Btn,
  Bubble,
  EmptyBlock,
  Gradient,
  Icon,
  ShimmerBlock,
  SquareBtn,
  SearchBar,
  Txt,
  useDesign,
  useSession,
  useUnreadNotifications,
} from '@avdan/mobile'

import { ProductCard } from '@/components/product-card'
import { StoreRow } from '@/components/store-row'
import { useCategories, useProducts, useVendors } from '../hooks/use-shop'
import {
  BANNER_ART,
  categoryArtFor,
  categoryToneFor,
  useHomeContent,
  type Linkable,
} from '../content/home-content'

const EDGE = 18
const HERO_H = 193
const HERO_ART_H = Math.round(HERO_H * 0.82)
const GAP = 12
const RAIL_SIZE = 8
const SELL_URL = process.env.EXPO_PUBLIC_VENDOR_URL ?? 'https://vendor.avdanstore.com/register'

type Listing = NonNullable<ReturnType<typeof useProducts>['data']>['items'][number]

function fillTo(count: number, real: Listing[], pool: Listing[]): Listing[] {
  const out = real.slice(0, count)
  for (const p of pool) {
    if (out.length >= count) break
    if (!out.some((o) => o.id === p.id)) out.push(p)
  }
  return out
}

function artRatio(art: string): number {
  const src = bannerSource(art)
  if (typeof src === 'number') {
    const r = Image.resolveAssetSource(src)
    if (r?.width && r?.height) return r.width / r.height
  }
  return 1.4
}

function bannerSource(art: string) {
  return art in BANNER_ART ? BANNER_ART[art as keyof typeof BANNER_ART] : { uri: art }
}

export function Home() {
  const { t, isDark } = useDesign()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const cardW = (width - EDGE * 2 - GAP) / 2
  const content = useHomeContent()
  const { isAuthenticated } = useSession()
  const { data: unreadCount } = useUnreadNotifications({ enabled: isAuthenticated })
  const unread = isAuthenticated ? (unreadCount ?? 0) : 0

  const { data: categories, isLoading: catsLoading } = useCategories()
  const popular = useProducts({ sort: 'popular', pageSize: 40 })
  const dealsQ = useProducts({ deal: true, sort: 'popular', pageSize: 2 })
  const newest = useProducts({ sort: 'newest', pageSize: RAIL_SIZE })
  const { data: vendors } = useVendors()

  const topLevel = useMemo(() => (categories ?? []).filter((c) => !c.parent_id), [categories])

  const go = (target: Linkable) => {
    if (target.href) {
      void Linking.openURL(target.href)
      return
    }
    const wanted = target.categoryName?.trim().toLowerCase()
    const match = wanted ? topLevel.find((c) => c.name.trim().toLowerCase() === wanted) : undefined
    if (match) router.push(`/categories/${match.id}?name=${encodeURIComponent(match.name)}`)
    else router.push('/products')
  }

  // Until the catalogue has real discounts, a short section is topped up so the page is never bare.
  const pool = popular.data?.items ?? []
  const deals = fillTo(2, dealsQ.data?.items ?? [], pool)
  const best = fillTo(RAIL_SIZE, pool, pool)

  const refreshing = newest.isRefetching || popular.isRefetching
  const refresh = () => {
    void dealsQ.refetch()
    void popular.refetch()
    void newest.refetch()
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.primary} />}
    >
      {/* Masthead: the original stacked logo (60 x 64), wishlist and notifications. */}
      <View style={[styles.mast, { paddingTop: insets.top + 4 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AVDAN home"
          onPress={() => router.navigate('/')}
          style={{ marginLeft: isDark ? 0 : -6 }}
        >
          <AvdanStackedLogo placement="header" decorative />
        </Pressable>
        <View style={{ flex: 1 }} />
        <SquareBtn icon="heart" label="Wishlist" onPress={() => router.push('/wishlist' as Href)} />
        <SquareBtn
          icon="bell"
          label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
          dot={unread > 0}
          onPress={() => router.push('/profile/notifications')}
        />
      </View>

      <View style={styles.body}>
        <SearchBar editable={false} onPress={() => router.push('/search')} />

        <View style={{ gap: 0 }}>
          <HeroCarousel slides={content.slides} onPress={go} />
          <BlockTitle title="Categories" link="See all" onLink={() => router.push('/categories')} />
          {catsLoading ? (
            <View style={styles.rail}>
              {[0, 1, 2, 3].map((i) => (
                <ShimmerBlock key={i} height={96} width={76} radius={20} />
              ))}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {topLevel.map((c) => {
                const art = categoryArtFor(c.name)
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityLabel={c.name}
                    onPress={() => router.push(`/categories/${c.id}?name=${encodeURIComponent(c.name)}`)}
                    style={styles.category}
                  >
                    <View style={[styles.tile, { backgroundColor: isDark ? t.faint : (categoryToneFor(c.name) ?? t.faint) }]}>
                      {art ? (
                        <Image source={art} resizeMode="contain" style={styles.tileArt} />
                      ) : (
                        <Icon name="grid" size={31} color={t.blue} />
                      )}
                    </View>
                    <Txt bold numberOfLines={2} style={{ fontSize: 12.5, lineHeight: 16, textAlign: 'center' }}>
                      {c.name}
                    </Txt>
                  </Pressable>
                )
              })}
            </ScrollView>
          )}
        </View>

        {content.strip ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${content.strip.title} ${content.strip.copy}`}
            onPress={() => router.push('/cart')}
            style={[styles.strip, { backgroundColor: t.faint }]}
          >
            <Bubble icon="truck" tone="bg" />
            <View style={{ flex: 1 }}>
              <Txt variant="body" bold>{content.strip.title}</Txt>
              <Txt variant="caption" color="muted">{content.strip.copy}</Txt>
            </View>
            <Icon name="right" size={17} color={t.ink} />
          </Pressable>
        ) : null}

        {content.pair.length > 0 ? (
          <View style={styles.grid}>
            {content.pair.map((b) => (
              <Pressable
                key={b.id}
                accessibilityRole="button"
                accessibilityLabel={b.title}
                onPress={() => go(b)}
                style={[styles.campaign, { width: cardW, backgroundColor: b.colour }]}
              >
                <Image source={bannerSource(b.art)} resizeMode="cover" style={styles.campaignArt} />
                <Gradient angle={180} stops={[{ offset: 0.32, color: b.colour }, { offset: 1, color: b.colour, opacity: 0 }]} />
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
                  <Txt variant="title" color="white" style={{ flex: 1 }}>{b.title}</Txt>
                  <Icon name="arrow" size={16} color="#fff" />
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {vendors?.items.length ? (
          <View style={{ gap: 12 }}>
            <BlockTitle title="Top stores" link="View all" onLink={() => router.push('/vendors')} />
            {vendors.items.slice(0, 3).map((v) => (
              <StoreRow key={v.id} vendor={v} />
            ))}
          </View>
        ) : null}

        {deals.length > 0 ? (
          <View>
            <BlockTitle title="Today's deals" link="View all" onLink={() => router.push('/products?view=deals')} />
            <View style={styles.grid}>
              {deals.map((p) => (
                <ProductCard key={p.id} product={p} width={cardW} />
              ))}
            </View>
          </View>
        ) : null}

        {best.length > 0 ? (
          <View>
            <BlockTitle title="Best sellers" link="View all" onLink={() => router.push('/products?view=best')} />
            <View style={styles.grid}>
              {best.map((p) => (
                <ProductCard key={p.id} product={p} width={cardW} />
              ))}
            </View>
          </View>
        ) : null}

        <View>
          <BlockTitle title="New arrivals" link="View all" onLink={() => router.push('/products?view=new')} />
          {newest.isLoading ? (
            <View style={styles.grid}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={{ width: cardW, gap: 8 }}>
                  <ShimmerBlock height={cardW} radius={17} />
                  <ShimmerBlock height={14} width="80%" />
                  <ShimmerBlock height={14} width="50%" />
                </View>
              ))}
            </View>
          ) : newest.isError ? (
            <EmptyBlock
              icon="offline"
              title="Couldn't load products"
              text="Something went wrong. Check your connection and try again."
              action="Retry"
              onAction={() => void newest.refetch()}
            />
          ) : (newest.data?.items.length ?? 0) === 0 ? (
            <View style={[styles.tint, { backgroundColor: t.soft }]}>
              <Txt variant="title">Nothing new yet</Txt>
              <Txt variant="small" color="muted">Browse other products while you wait.</Txt>
              <Btn label="Browse products" variant="secondary" onPress={() => router.push('/products')} />
            </View>
          ) : (
            <View style={styles.grid}>
              {newest.data?.items.map((p) => (
                <ProductCard key={p.id} product={p} width={cardW} />
              ))}
            </View>
          )}
        </View>

        {content.seller ? (
          <View style={[styles.seller, { backgroundColor: '#142d6a' }]}>
            <Image source={BANNER_ART.sell} resizeMode="cover" style={styles.sellerArt} />
            <Gradient stops={[{ offset: 0.15, color: '#102870' }, { offset: 0.38, color: '#102870', opacity: 0.8 }, { offset: 0.74, color: '#102870', opacity: 0 }]} />
            <Txt variant="caption" bold style={{ color: '#ffb52e', textTransform: 'uppercase', letterSpacing: 0.6 }}>{content.seller.label}</Txt>
            <Txt variant="section" color="white" style={{ fontSize: 23, lineHeight: 27, marginTop: 11, marginBottom: 18, maxWidth: '60%' }}>
              {content.seller.title}
            </Txt>
            <Btn small label={content.seller.action} onPress={() => void Linking.openURL(SELL_URL)} style={{ alignSelf: 'flex-start' }} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  )
}

function HeroCarousel({ slides, onPress }: { slides: ReturnType<typeof useHomeContent>['slides']; onPress: (l: Linkable) => void }) {
  const { t } = useDesign()
  const { width } = useWindowDimensions()
  const [index, setIndex] = useState(0)
  const w = width - EDGE * 2
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(Math.round(e.nativeEvent.contentOffset.x / (w + 10)))
  if (slides.length === 0) return null
  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled={false}
        snapToInterval={w + 10}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onEnd}
        scrollEnabled={slides.length > 1}
        contentContainerStyle={{ gap: 10 }}
        accessibilityLabel="Featured collections"
      >
        {slides.map((s) => (
          <View key={s.id} style={[styles.hero, { width: w, backgroundColor: s.colour }]}>
            <Image source={bannerSource(s.art)} resizeMode="contain" style={[styles.heroArt, { width: HERO_ART_H * artRatio(s.art) }]} />
            <Gradient stops={[{ offset: 0.04, color: s.colour }, { offset: 0.32, color: s.colour }, { offset: 0.69, color: s.colour, opacity: 0 }]} />
            <Txt variant="caption" bold color="white" style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>{s.label}</Txt>
            <Txt variant="hero" color="white" style={{ marginVertical: 7, maxWidth: '62%' }}>
              {s.headline}
              {'\n'}
              <Txt variant="hero" style={{ color: t.gold }}>{s.accent}</Txt>
            </Txt>
            <Txt variant="caption" color="white" style={{ maxWidth: '58%' }}>{s.copy}</Txt>
            {s.button ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={s.button}
                onPress={() => onPress(s)}
                style={styles.heroBtn}
              >
                <Txt bold style={{ color: '#14213b', fontSize: 13 }}>{s.button}</Txt>
                <Icon name="arrow" size={15} color="#14213b" />
              </Pressable>
            ) : null}
          </View>
        ))}
      </ScrollView>
      {slides.length > 1 ? (
        <View style={styles.pips} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {slides.map((s, i) => (
            <View key={s.id} style={{ height: 5, width: i === index ? 17 : 5, borderRadius: 3, backgroundColor: i === index ? t.primary : t.line }} />
          ))}
        </View>
      ) : (
        <View style={{ height: 12 }} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  mast: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: EDGE, paddingRight: 14, paddingBottom: 8, minHeight: 76 },
  body: { paddingHorizontal: EDGE, gap: 20 },
  rail: { flexDirection: 'row', gap: 10, paddingRight: EDGE, paddingVertical: 4 },
  tileArt: { width: '91%', height: '91%' },
  category: { width: 76, alignItems: 'center', gap: 7 },
  tile: { width: 70, height: 70, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 15 },
  hero: { height: 193, borderRadius: 20, paddingVertical: 20, paddingHorizontal: 17, overflow: 'hidden', justifyContent: 'center', alignItems: 'flex-start' },
  heroArt: { position: 'absolute', right: -8, bottom: 193 * 0.06, height: HERO_ART_H },
  heroBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 13, borderRadius: 12, backgroundColor: '#fff', marginTop: 13 },
  pips: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', height: 20, marginTop: 6 },
  campaign: { minHeight: 135, borderRadius: 17, padding: 15, overflow: 'hidden' },
  campaignArt: { position: 'absolute', right: 0, bottom: 0, height: '100%', width: '100%' },
  tint: { borderRadius: 16, padding: 16, gap: 10, alignItems: 'flex-start' },
  seller: { minHeight: 190, borderRadius: 17, paddingHorizontal: 18, paddingVertical: 23, overflow: 'hidden' },
  sellerArt: { position: 'absolute', right: 0, bottom: 0, height: '100%', width: '100%' },
})
