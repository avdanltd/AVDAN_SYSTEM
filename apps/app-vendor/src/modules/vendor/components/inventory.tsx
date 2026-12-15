import { useState } from 'react'
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { AlertTriangle, Package, Pencil, Search } from 'lucide-react-native'
import { Badge, Button, Card, EmptyState, Skeleton, fonts, formatKobo, radius, spacing, useTheme } from '@avdan/mobile'

import { useSetAvailability, useUpdatePrice, useUpdateStock, useVendorProfile } from '../hooks/use-vendor'
import { FILTERS, SORTS, arrange, stockState, type InventoryFilter, type InventorySort } from '../lib/inventory'
import type { Product } from '../types'

function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  const { colors } = useTheme()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityState={{ selected: on }}
            style={[
              styles.chip,
              { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.card },
            ]}
          >
            <Text style={[styles.small, { color: on ? colors.primaryForeground : colors.foreground }]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** Number boxes under a product, to change its price or stock without opening it. */
function Editor({
  fields,
  note,
  decimal,
  saving,
  onCancel,
  onSave,
}: {
  fields: { key: string; label: string; value: number }[]
  note?: string
  decimal?: boolean
  saving: boolean
  onCancel: () => void
  onSave: (values: Record<string, number>) => void
}) {
  const { colors } = useTheme()
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, String(f.value)])),
  )
  const values = Object.fromEntries(
    Object.entries(draft).map(([k, v]) => [k, v.trim() === '' ? NaN : Number(v)]),
  )
  const valid = Object.values(values).every((n) => Number.isFinite(n) && n >= 0 && (decimal || Number.isInteger(n)))

  return (
    <View style={styles.editor}>
      <View style={styles.fields}>
        {fields.map((f, i) => (
          <View key={f.key} style={styles.field}>
            <Text style={[styles.small, { color: colors.mutedForeground }]}>{f.label}</Text>
            <TextInput
              value={draft[f.key]}
              onChangeText={(t) => setDraft({ ...draft, [f.key]: t })}
              keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
              autoFocus={i === 0}
              selectTextOnFocus
              style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
            />
          </View>
        ))}
      </View>
      {note ? <Text style={[styles.small, { color: colors.mutedForeground }]}>{note}</Text> : null}
      <View style={styles.fields}>
        <Button label="Save" onPress={() => onSave(values)} disabled={!valid} loading={saving} fullWidth={false} />
        <Button label="Cancel" variant="ghost" onPress={onCancel} fullWidth={false} />
      </View>
    </View>
  )
}

function Row({ product }: { product: Product }) {
  const { colors } = useTheme()
  const [editing, setEditing] = useState<'price' | 'stock' | null>(null)
  const price = useUpdatePrice()
  const stock = useUpdateStock()
  const availability = useSetAvailability()
  const state = stockState(product)
  const byColour = (product.colors ?? []).length > 0 && Object.keys(product.variant_stock ?? {}).length > 0
  const perSize = byColour || Object.keys(product.size_stock ?? {}).length > 0
  // A product priced per size changes its prices in the product form, not here.
  const pricedBySize = Object.keys(product.size_prices ?? {}).length > 0
  const stockFields = byColour
    ? Object.entries(product.variant_stock ?? {}).map(([key, value]) => ({
        key,
        label: key.split('|').filter(Boolean).join(' · '),
        value,
      }))
    : (product.sizes ?? []).map((s) => ({ key: s, label: s, value: product.size_stock?.[s] ?? 0 }))
  const alert = state !== 'in'
  const image = product.image_urls?.[0]
  const done = () => setEditing(null)

  return (
    <Card style={[styles.card, alert && { borderColor: colors.destructive, borderWidth: 1 }]}>
      <View style={styles.head}>
        {image ? (
          <Image source={{ uri: image }} resizeMethod="resize" style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: colors.muted }]}>
            <Package size={18} color={colors.subtleForeground} />
          </View>
        )}
        <View style={styles.flex}>
          <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
            {product.name}
          </Text>
          <Text style={[styles.small, { color: colors.mutedForeground }]} numberOfLines={1}>
            {product.category_name ?? 'No category'} ·{' '}
            {product.pricing_model === 'COMMISSION' ? `Commission ${product.commission_percent}%` : 'Markup'} ·{' '}
            {product.units_sold ?? 0} sold
          </Text>
        </View>
        <Badge
          label={state === 'in' ? 'In stock' : state === 'low' ? 'Low stock' : 'Out of stock'}
          bg={colors.muted}
          fg={alert ? colors.destructive : colors.mutedForeground}
        />
      </View>

      <View style={styles.values}>
        <Pressable
          style={styles.value}
          onPress={() => (pricedBySize ? undefined : setEditing('price'))}
          accessibilityLabel={pricedBySize ? 'Prices are set per size in the product form' : 'Change price'}
        >
          <Text style={[styles.strong, { color: colors.foreground }]}>{pricedBySize ? 'from ' : ''}{formatKobo(product.price_kobo)}</Text>
          <Pencil size={13} color={colors.subtleForeground} />
        </Pressable>
        <Pressable style={styles.value} onPress={() => setEditing('stock')} accessibilityLabel="Change stock">
          {alert ? <AlertTriangle size={14} color={colors.destructive} /> : null}
          <Text style={[styles.strong, { color: alert ? colors.destructive : colors.foreground }]}>
            {product.stock_qty} in stock
          </Text>
          <Pencil size={13} color={colors.subtleForeground} />
        </Pressable>
        <View style={styles.value}>
          <Text style={[styles.small, { color: colors.mutedForeground }]}>{product.available ? 'Active' : 'Hidden'}</Text>
          <Switch
            value={product.available}
            onValueChange={(available) => availability.mutate({ productId: product.id, available })}
            disabled={availability.isPending}
          />
        </View>
      </View>

      {editing === 'price' ? (
        <Editor
          fields={[{ key: 'naira', label: 'Price (₦)', value: product.price_kobo / 100 }]}
          decimal
          note="A new price goes to AVDAN for review. The product is hidden until approved."
          saving={price.isPending}
          onCancel={done}
          onSave={({ naira }) => {
            const price_kobo = Math.round((naira ?? 0) * 100)
            if (price_kobo === product.price_kobo || price_kobo <= 0) return done()
            price.mutate({ productId: product.id, price_kobo }, { onSuccess: done })
          }}
        />
      ) : null}
      {editing === 'stock' ? (
        <Editor
          fields={
            perSize ? stockFields : [{ key: 'total', label: 'Units in stock', value: product.stock_qty }]
          }
          saving={stock.isPending}
          onCancel={done}
          onSave={(values) =>
            stock.mutate(
              byColour
                ? { productId: product.id, variant_stock: values }
                : perSize
                  ? { productId: product.id, size_stock: values }
                  : { productId: product.id, stock_qty: values.total },
              { onSuccess: done },
            )
          }
        />
      ) : null}
    </Card>
  )
}

export function Inventory() {
  const { colors } = useTheme()
  const { data, isLoading, isRefetching, error, refetch } = useVendorProfile()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<InventoryFilter>('all')
  const [sort, setSort] = useState<InventorySort>('name')
  const all = data?.products ?? []
  const shown = arrange(all, search, filter, sort)

  if (isLoading) {
    return (
      <View style={styles.list}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={96} />
        ))}
      </View>
    )
  }

  return (
    <FlatList
      data={shown}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <Row product={item} />}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={[styles.search, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Search size={16} color={colors.subtleForeground} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search by product name"
              placeholderTextColor={colors.subtleForeground}
              style={[styles.flex, styles.searchInput, { color: colors.foreground }]}
            />
          </View>
          <Chips options={FILTERS} value={filter} onChange={setFilter} />
          <Text style={[styles.small, { color: colors.mutedForeground }]}>Sort by</Text>
          <Chips options={SORTS} value={sort} onChange={setSort} />
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          title={error ? 'Couldn’t load your inventory' : all.length === 0 ? 'No products yet' : 'No matching products'}
          description={error ? 'Pull down to try again.' : 'Try another word or filter.'}
        />
      }
    />
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  header: { gap: spacing.sm },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
  },
  searchInput: { paddingVertical: 10, fontFamily: fonts.sans, fontSize: 14 },
  chips: { gap: spacing.sm },
  chip: { borderWidth: 1, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: 7 },
  card: { padding: spacing.md, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 48, height: 48, borderRadius: radius.md },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.sansSemiBold, fontSize: 15 },
  small: { fontFamily: fonts.sans, fontSize: 12 },
  strong: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  values: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  value: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  editor: { gap: spacing.sm },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { gap: 2 },
  input: {
    minWidth: 90,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    fontFamily: fonts.sans,
    fontSize: 14,
  },
})
