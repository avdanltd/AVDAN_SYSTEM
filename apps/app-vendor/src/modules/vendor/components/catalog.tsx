import { useEffect, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Switch, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  Box,
  Btn,
  Divider,
  EmptyBlock,
  Icon,
  Money,
  Notice,
  SearchBar,
  ShimmerBlock,
  Txt,
  formatKobo,
  useDesign,
} from '@avdan/mobile'

import { useSetAvailability, useVendorProfile } from '../hooks/use-vendor'
import { FilterPills, type PillOption } from './filter-pills'
import { ProductPills, ProductThumb, optionsLine, useOnline } from './product-parts'
import {
  onPlatformDeal,
  pricedBySize,
  statusCounts,
  statusOf,
  type StatusFilter,
} from '../lib/product-status'
import type { Product } from '../types'

const PAGE = 20

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'awaiting', label: 'Awaiting approval' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'out_of_stock', label: 'Out of stock' },
]

function ProductRow({ product, onPress }: { product: Product; onPress: () => void }) {
  const { t } = useDesign()
  const { mutate, isPending } = useSetAvailability()
  // The switch moves at once; a failed request puts it back.
  const [shown, setShown] = useState<boolean | null>(null)
  const available = shown ?? product.available
  const deal = onPlatformDeal(product)
  const bySize = pricedBySize(product)
  const line = optionsLine(product, formatKobo)
  const rejected = product.approval_status === 'REJECTED'
  const pending = product.approval_status === 'PENDING'

  const toggle = (next: boolean) => {
    setShown(next)
    mutate(
      { productId: product.id, available: next },
      { onError: () => setShown(null), onSettled: () => setShown(null) },
    )
  }

  return (
    <Box style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, open`}
        style={styles.linkInner}
      >
        <ProductThumb product={product} />
        <View style={styles.flex}>
          <ProductPills product={product} />
          <Txt variant="title" numberOfLines={2} style={{ marginTop: 5 }}>{product.name}</Txt>
          <Txt variant="caption" color="muted" numberOfLines={1}>{product.category_name ?? 'No category'}</Txt>
        </View>
        <Icon name="right" size={18} color={t.ink} />
      </Pressable>

      <Divider />

      <View style={styles.values}>
        <View style={styles.flex}>
          <Txt variant="caption" color="muted">{product.pricing_model === 'COMMISSION' ? 'Selling price' : 'Vendor price'}</Txt>
          <Money label={`${bySize ? 'from ' : ''}${formatKobo(product.price_kobo)}`} size={16} />
          {deal && product.compare_at_price_kobo ? <Money label={formatKobo(product.compare_at_price_kobo)} previous /> : null}
        </View>
        <View style={styles.flex}>
          <Txt variant="caption" color="muted">Stock</Txt>
          <Txt bold>{String(product.stock_qty)}</Txt>
        </View>
        <View style={styles.switchWrap}>
          <Txt variant="caption" color="muted">{available ? 'Visible' : 'Hidden'}</Txt>
          <Switch
            accessibilityLabel={`${product.name} visible to customers`}
            value={available}
            disabled={isPending}
            onValueChange={toggle}
            trackColor={{ true: t.primary, false: t.line }}
            thumbColor="#ffffff"
          />
        </View>
      </View>

      {line ? <Txt variant="caption" color="muted">{line}</Txt> : null}
      {deal || (product.special_delivery_fee_kobo ?? 0) > 0 ? (
        <Txt variant="caption" color="muted">
          {deal && (product.special_delivery_fee_kobo ?? 0) > 0
            ? 'Platform deal and special delivery fee · AVDAN managed'
            : deal
              ? 'Platform deal · AVDAN managed, price cannot be changed'
              : 'Special delivery fee · AVDAN managed'}
        </Txt>
      ) : null}
      {pending ? <Notice tone="warn" icon="clock">Awaiting AVDAN approval. Customers cannot see it yet.</Notice> : null}
      {rejected ? (
        <View style={[styles.reject, { backgroundColor: t.redbg }]}>
          <Icon name="info" size={18} color={t.red} />
          <View style={styles.flex}>
            <Txt bold color="red">Needs a correction</Txt>
            <Txt variant="small" color="red">{product.rejection_reason?.trim() || 'AVDAN did not approve this product.'}</Txt>
            <Txt variant="small" bold color="red" style={{ marginTop: 4 }}>Edit it to resubmit</Txt>
          </View>
        </View>
      ) : null}
    </Box>
  )
}

export function Catalog() {
  const router = useRouter()
  const { t } = useDesign()
  const online = useOnline()
  const { data: profile, isLoading, isError, isRefetching, refetch } = useVendorProfile()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [visible, setVisible] = useState(PAGE)
  const [dismissedReject, setDismissedReject] = useState(false)

  // The rejected-product banner on Home opens this tab already filtered.
  const { show } = useLocalSearchParams<{ show?: string }>()
  useEffect(() => {
    const wanted = FILTERS.find((f) => f.value === show)
    if (!wanted) return
    setFilter(wanted.value)
    router.setParams({ show: undefined })
  }, [show, router])

  const all = useMemo(() => profile?.products ?? [], [profile])
  const counts = useMemo(() => statusCounts(all), [all])
  const options: PillOption<StatusFilter>[] = FILTERS.map((f) => ({ ...f, count: counts[f.value] }))

  const products = useMemo(() => {
    const list = all.filter((p) => filter === 'all' || statusOf(p) === filter)
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter((p) => p.name.toLowerCase().includes(q) || (p.category_name ?? '').toLowerCase().includes(q))
  }, [all, query, filter])

  useEffect(() => setVisible(PAGE), [query, filter])

  const filtering = query.trim() !== '' || filter !== 'all'
  const clear = () => {
    setQuery('')
    setFilter('all')
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Txt variant="caption" bold color="muted">Manage your store</Txt>
          <Txt variant="largeTitle" accessibilityRole="header">Catalog</Txt>
          <Txt variant="caption" color="muted">{`${counts.all} ${counts.all === 1 ? 'product' : 'products'}`}</Txt>
        </View>
        <Btn label="Add" icon="plus" onPress={() => router.push('/catalog/new')} />
      </View>

      <Btn
        label="Manage inventory"
        variant="secondary"
        icon="box"
        iconRight="right"
        onPress={() => router.push('/catalog/inventory')}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search products" />
      <FilterPills options={options} value={filter} onChange={setFilter} />

      {!online ? <Notice tone="warn" icon="offline">You are offline. Changes will not save until you reconnect.</Notice> : null}
      {counts.rejected > 0 && !dismissedReject && filter !== 'rejected' ? (
        <View style={[styles.reject, { backgroundColor: t.warnbg }]}>
          <Icon name="info" size={20} color={t.warn} />
          <View style={styles.flex}>
            <Txt bold style={{ color: t.warn }}>
              {counts.rejected === 1 ? '1 product needs a correction' : `${counts.rejected} products need a correction`}
            </Txt>
            <Txt variant="small" style={{ color: t.warn }}>Open a rejected product to see AVDAN&apos;s reason.</Txt>
            <Btn label="Review products" variant="secondary" small onPress={() => setFilter('rejected')} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
          </View>
          <SmallClose onPress={() => setDismissedReject(true)} />
        </View>
      ) : null}
    </View>
  )

  if (isLoading) {
    return (
      <View style={styles.list}>
        {header}
        {[0, 1, 2].map((i) => (
          <Box key={i} style={styles.card}>
            <ShimmerBlock height={58} />
            <ShimmerBlock height={34} />
          </Box>
        ))}
      </View>
    )
  }

  if (isError && !profile) {
    return (
      <View style={styles.list}>
        {header}
        <EmptyBlock
          icon={online ? 'info' : 'offline'}
          tone="danger"
          title={online ? "Couldn't load your catalog" : "You're offline"}
          text={online ? 'Something went wrong. Please try again.' : 'Check your connection, then try again.'}
          action="Try again"
          onAction={() => void refetch()}
        />
      </View>
    )
  }

  return (
    <FlatList
      data={products.slice(0, visible)}
      keyExtractor={(p) => p.id}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onEndReachedThreshold={0.4}
      onEndReached={() => setVisible((n) => (n < products.length ? n + PAGE : n))}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={t.primary} />}
      ListHeaderComponent={header}
      renderItem={({ item }) => <ProductRow product={item} onPress={() => router.push(`/catalog/${item.id}`)} />}
      ListEmptyComponent={
        filtering ? (
          <EmptyBlock
            icon="search"
            title="No matching products"
            text="Nothing here with this search or filter."
            action="Clear filters"
            onAction={clear}
          />
        ) : (
          <EmptyBlock
            icon="box"
            title="No products yet"
            text="Add your first product so customers can start ordering."
            action="Add a product"
            onAction={() => router.push('/catalog/new')}
          />
        )
      }
      ListFooterComponent={
        <View>
          {visible < products.length ? (
            <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>Loading more…</Txt>
          ) : null}
        </View>
      }
    />
  )
}

function SmallClose({ onPress }: { onPress: () => void }) {
  const { t } = useDesign()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onPress} hitSlop={10} style={styles.close}>
      <Icon name="x" size={18} color={t.warn} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 18, paddingBottom: 40, gap: 12 },
  header: { gap: 12, paddingTop: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { gap: 12 },
  linkInner: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  values: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchWrap: { alignItems: 'flex-end', gap: 2 },
  reject: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginRight: -10 },
})
