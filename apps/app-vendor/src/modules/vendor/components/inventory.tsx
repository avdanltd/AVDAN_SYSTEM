import { useEffect, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Switch, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  Box,
  Btn,
  Divider,
  EmptyBlock,
  Field,
  Icon,
  Money,
  Notice,
  SearchBar,
  ShimmerBlock,
  SquareBtn,
  Toolbar,
  Txt,
  formatKobo,
  useDesign,
} from '@avdan/mobile'

import { useSetAvailability, useUpdatePrice, useUpdateStock, useVendorProfile } from '../hooks/use-vendor'
import {
  FILTERS,
  SORTS,
  arrange,
  inventoryCounts,
  inventorySummary,
  isInventoryFilter,
  type InventoryFilter,
  type InventorySort,
} from '../lib/inventory'
import { PRICE_REASON, STOCK_REASON, koboToNairaText, nairaTextToKobo, parseWholeCount } from '../lib/money'
import { onPlatformDeal, pricedBySize } from '../lib/product-status'
import type { Product } from '../types'
import { EditSheet } from './edit-sheet'
import { FilterPills, type PillOption } from './filter-pills'
import { ProductPills, ProductThumb, useOnline } from './product-parts'

const PAGE = 20

/** "39 · White" becomes "Size 39 · White"; a pack unit like 5KG stays as it is. */
function variantLabel(key: string): string {
  const [size = '', colour = ''] = key.split('|')
  const sized = /^\d+(\.\d+)?$|^(X{0,3}S|M|L|X{0,3}L)$/i.test(size) ? `Size ${size}` : size
  return [sized, colour].filter(Boolean).join(' · ') || 'Stock'
}

function stockFieldsOf(p: Product): { key: string; label: string; value: number }[] {
  const byColour = (p.colors ?? []).length > 0 && Object.keys(p.variant_stock ?? {}).length > 0
  if (byColour) {
    return Object.entries(p.variant_stock ?? {}).map(([key, value]) => ({ key, label: variantLabel(key), value }))
  }
  if (Object.keys(p.size_stock ?? {}).length > 0 || (p.sizes ?? []).length > 0) {
    const keys = (p.sizes ?? []).length > 0 ? (p.sizes ?? []) : Object.keys(p.size_stock ?? {})
    return keys.map((s) => ({ key: s, label: variantLabel(s), value: p.size_stock?.[s] ?? 0 }))
  }
  return []
}

/* ── Price editor ───────────────────────────────────────────────────────────── */

function PriceSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const { mutate, isPending } = useUpdatePrice()
  const [text, setText] = useState(koboToNairaText(product.price_kobo))
  const [touched, setTouched] = useState(false)
  const kobo = nairaTextToKobo(text)
  const error = touched && kobo === null ? PRICE_REASON : undefined
  const save = () => {
    setTouched(true)
    if (kobo === null) return
    if (kobo === product.price_kobo) return onClose()
    mutate({ productId: product.id, price_kobo: kobo }, { onSuccess: onClose })
  }
  return (
    <>
      <ProductLine product={product} />
      <Field
        label={product.pricing_model === 'COMMISSION' ? 'Selling price (₦)' : 'Vendor price (₦)'}
        value={text}
        onChangeText={(v) => {
          setText(v)
          setTouched(true)
        }}
        keyboardType="decimal-pad"
        autoFocus
        selectTextOnFocus
        error={error}
      />
      <Notice tone="warn" icon="info">
        A new price goes to AVDAN for review. The product is hidden until approved.
      </Notice>
      <Btn label="Save & submit for review" busy={isPending} busyLabel="Submitting" onPress={save} />
      <Btn label="Cancel" variant="secondary" onPress={onClose} />
    </>
  )
}

/* ── Stock editor ───────────────────────────────────────────────────────────── */

function StockSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const { mutate, isPending } = useUpdateStock()
  const fields = useMemo(() => stockFieldsOf(product), [product])
  const byColour = (product.colors ?? []).length > 0 && Object.keys(product.variant_stock ?? {}).length > 0
  const perOption = fields.length > 0
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    perOption
      ? Object.fromEntries(fields.map((f) => [f.key, String(f.value)]))
      : { total: String(product.stock_qty) },
  )
  const [touched, setTouched] = useState(false)
  const parsed = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, parseWholeCount(v)]))
  const valid = Object.values(parsed).every((n) => n !== null)

  const save = () => {
    setTouched(true)
    if (!valid) return
    const values = parsed as Record<string, number>
    mutate(
      byColour
        ? { productId: product.id, variant_stock: values }
        : perOption
          ? { productId: product.id, size_stock: values }
          : { productId: product.id, stock_qty: values.total ?? 0 },
      { onSuccess: onClose },
    )
  }

  const rows = perOption ? fields : [{ key: 'total', label: 'Units in stock', value: product.stock_qty }]
  return (
    <>
      <ProductLine product={product} />
      {rows.map((f, i) => (
        <Field
          key={f.key}
          label={f.label}
          value={draft[f.key] ?? ''}
          onChangeText={(v) => {
            setDraft({ ...draft, [f.key]: v })
            setTouched(true)
          }}
          keyboardType="number-pad"
          autoFocus={i === 0}
          selectTextOnFocus
          error={touched && parsed[f.key] === null ? STOCK_REASON : undefined}
        />
      ))}
      <Txt variant="small" color="muted">Stock of 0 hides the product. 1–5 is low stock.</Txt>
      <Btn label="Save stock" busy={isPending} busyLabel="Saving" onPress={save} />
      <Btn label="Cancel" variant="secondary" onPress={onClose} />
    </>
  )
}

function ProductLine({ product }: { product: Product }) {
  return (
    <View style={styles.line}>
      <ProductThumb product={product} size={48} />
      <Txt bold numberOfLines={2} style={styles.flex}>{product.name}</Txt>
    </View>
  )
}

/* ── Row ────────────────────────────────────────────────────────────────────── */

type Editing = { product: Product; kind: 'price' | 'stock' } | null

function Row({ product, onEdit, onOpen }: { product: Product; onEdit: (k: 'price' | 'stock') => void; onOpen: () => void }) {
  const { t } = useDesign()
  const availability = useSetAvailability()
  const [shown, setShown] = useState<boolean | null>(null)
  const available = shown ?? product.available
  const deal = onPlatformDeal(product)
  const bySize = pricedBySize(product)
  const priceLocked = deal || bySize

  const toggle = (next: boolean) => {
    setShown(next)
    availability.mutate({ productId: product.id, available: next }, { onSettled: () => setShown(null) })
  }

  return (
    <Box style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${product.name}, open`} onPress={onOpen} style={styles.head}>
        <ProductThumb product={product} />
        <View style={styles.flex}>
          <ProductPills product={product} />
          <Txt variant="title" numberOfLines={2} style={{ marginTop: 5 }}>{product.name}</Txt>
          <Txt variant="caption" color="muted" numberOfLines={1}>
            {`${product.category_name ?? 'No category'} · ${product.pricing_model === 'COMMISSION' ? 'Commission' : 'Markup'} · ${product.units_sold ?? 0} sold`}
          </Txt>
        </View>
        <Icon name="right" size={18} color={t.ink} />
      </Pressable>
      <Divider />
      <View style={styles.values}>
        <View style={styles.flex}>
          <Txt variant="caption" color="muted">{product.pricing_model === 'COMMISSION' ? 'Selling price' : 'Vendor price'}</Txt>
          <View style={styles.inline}>
            <Money label={`${bySize ? 'from ' : ''}${formatKobo(product.price_kobo)}`} size={16} />
            {priceLocked ? null : <SquareBtn icon="edit" label={`Change price of ${product.name}`} size={18} onPress={() => onEdit('price')} />}
          </View>
          {deal && product.compare_at_price_kobo ? <Money label={formatKobo(product.compare_at_price_kobo)} previous /> : null}
        </View>
        <View style={styles.flex}>
          <Txt variant="caption" color="muted">Stock</Txt>
          <View style={styles.inline}>
            <Txt bold>{String(product.stock_qty)}</Txt>
            <SquareBtn icon="edit" label={`Change stock of ${product.name}`} size={18} onPress={() => onEdit('stock')} />
          </View>
        </View>
        <View style={styles.switchWrap}>
          <Txt variant="caption" color="muted">{available ? 'Visible' : 'Hidden'}</Txt>
          <Switch
            accessibilityLabel={`${product.name} visible to customers`}
            value={available}
            disabled={availability.isPending}
            onValueChange={toggle}
            trackColor={{ true: t.primary, false: t.line }}
            thumbColor="#ffffff"
          />
        </View>
      </View>
      {bySize ? (
        <Txt variant="caption" color="muted">Prices are set per size. Change them by editing the product.</Txt>
      ) : deal ? (
        <Txt variant="caption" color="muted">Platform deal · AVDAN managed, price cannot be changed.</Txt>
      ) : null}
    </Box>
  )
}

/* ── Screen ─────────────────────────────────────────────────────────────────── */

export function Inventory() {
  const router = useRouter()
  const { t } = useDesign()
  const online = useOnline()
  const { data, isLoading, isError, isRefetching, refetch } = useVendorProfile()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<InventoryFilter>('all')
  const [sort, setSort] = useState<InventorySort>('name')
  const [sortOpen, setSortOpen] = useState(false)
  const [editing, setEditing] = useState<Editing>(null)
  const [visible, setVisible] = useState(PAGE)

  // Home deep-links here already filtered (e.g. ?filter=low).
  const params = useLocalSearchParams<{ filter?: string }>()
  useEffect(() => {
    if (isInventoryFilter(params.filter)) setFilter(params.filter)
  }, [params.filter])

  const all = useMemo(() => data?.products ?? [], [data])
  const counts = useMemo(() => inventoryCounts(all), [all])
  const summary = inventorySummary(counts)
  const shown = useMemo(() => arrange(all, search, filter, sort), [all, search, filter, sort])
  useEffect(() => setVisible(PAGE), [search, filter, sort])
  const options: PillOption<InventoryFilter>[] = FILTERS.map((f) => ({ ...f, count: counts[f.value] }))
  const sortLabel = SORTS.find((s) => s.value === sort)?.label ?? 'Name'
  const filtering = search.trim() !== '' || filter !== 'all'
  const close = () => setEditing(null)

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Txt variant="caption" bold color="muted">Stock and pricing</Txt>
          <Txt variant="largeTitle" accessibilityRole="header">Inventory</Txt>
          <Txt variant="caption" color="muted">{`${counts.all} ${counts.all === 1 ? 'product' : 'products'}`}</Txt>
        </View>
        <SquareBtn icon="refresh" label="Refresh" onPress={() => void refetch()} />
      </View>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search products" />
      <FilterPills options={options} value={filter} onChange={setFilter} />
      {!online ? <Notice tone="warn" icon="offline">You are offline. Changes will not save until you reconnect.</Notice> : null}
      {summary ? (
        <View style={[styles.summary, { backgroundColor: t.warnbg }]} accessibilityRole="alert">
          <Icon name="info" size={20} color={t.warn} />
          <View style={styles.flex}>
            <Txt bold style={{ color: t.warn }}>{summary.title}</Txt>
            <Txt variant="small" style={{ color: t.warn }}>{summary.text}</Txt>
          </View>
        </View>
      ) : null}
      <View style={styles.sortRow}>
        <Txt color="muted" style={styles.flex}>Sort by</Txt>
        <Btn label={sortLabel} variant="secondary" small iconRight="down" onPress={() => setSortOpen(true)} />
      </View>
    </View>
  )

  return (
    <View style={[styles.screen, { backgroundColor: t.bg }]}>
      <Toolbar title="Inventory" onBack={() => router.back()} />
      {isLoading ? (
        <View style={styles.list}>
          {header}
          {[0, 1, 2].map((i) => (
            <Box key={i} style={styles.card}>
              <ShimmerBlock height={58} />
              <ShimmerBlock height={34} />
            </Box>
          ))}
        </View>
      ) : isError && !data ? (
        <View style={styles.list}>
          <EmptyBlock
            icon={online ? 'info' : 'offline'}
            tone="danger"
            title={online ? "Couldn't load your inventory" : "You're offline"}
            text={online ? 'Something went wrong. Please try again.' : 'Check your connection, then try again.'}
            action="Try again"
            onAction={() => void refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={shown.slice(0, visible)}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onEndReachedThreshold={0.4}
          onEndReached={() => setVisible((n) => (n < shown.length ? n + PAGE : n))}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={t.primary} />}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <Row
              product={item}
              onOpen={() => router.push(`/catalog/${item.id}`)}
              onEdit={(kind) => setEditing({ product: item, kind })}
            />
          )}
          ListEmptyComponent={
            filtering ? (
              <EmptyBlock
                icon="search"
                title="No matching products"
                text="Nothing here with this search or filter."
                action="Clear filters"
                onAction={() => {
                  setSearch('')
                  setFilter('all')
                }}
              />
            ) : (
              <EmptyBlock
                icon="box"
                title="No products yet"
                text="Add a product to manage its stock and price here."
                action="Add a product"
                onAction={() => router.push('/catalog/new')}
              />
            )
          }
        />
      )}

      <EditSheet visible={sortOpen} title="Sort by" onClose={() => setSortOpen(false)}>
        {SORTS.map((s) => {
          const on = s.value === sort
          return (
            <Pressable
              key={s.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                setSort(s.value)
                setSortOpen(false)
              }}
              style={[styles.option, { borderColor: on ? t.blue : t.line, backgroundColor: on ? t.faint : t.bg }]}
            >
              <Txt bold style={{ color: on ? t.blue : t.ink }}>{s.label}</Txt>
              {on ? <Icon name="check" size={18} color={t.blue} /> : null}
            </Pressable>
          )
        })}
      </EditSheet>

      <EditSheet
        visible={editing !== null}
        title={editing?.kind === 'price' ? 'Edit price' : (editing && stockFieldsOf(editing.product).length > 0 ? 'Edit variant stock' : 'Edit stock')}
        onClose={close}
      >
        {editing?.kind === 'price' ? <PriceSheet key={editing.product.id} product={editing.product} onClose={close} /> : null}
        {editing?.kind === 'stock' ? <StockSheet key={editing.product.id} product={editing.product} onClose={close} /> : null}
      </EditSheet>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1 },
  list: { paddingHorizontal: 18, paddingBottom: 40, gap: 12 },
  header: { gap: 12, paddingTop: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summary: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  values: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  switchWrap: { alignItems: 'flex-end', gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 14, paddingHorizontal: 14 },
})
