import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { BigTitle, EmptyBlock, SearchBar, ShimmerBlock, Txt, designLayout, useDesign } from '@avdan/mobile'

import { LoadFailed } from '@/components/catalog'
import { StoreRow } from '@/components/store-row'
import { useSearch, useVendors } from '../hooks/use-shop'
import type { Vendor } from '../types'
import { FilterRail, FilterSheet, type FilterValue, type SortOption } from './location-filter'

const EDGE = designLayout.edge
const DEBOUNCE_MS = 350

// The list API has no sort parameter (Near me already orders nearest first), so these order the
// stores that are on screen.
const SORTS: SortOption[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Top rated' },
  { value: 'name', label: 'Name A to Z' },
]

function ordered(list: Vendor[], sort: string | undefined): Vendor[] {
  if (sort === 'rating') {
    return [...list].sort((a, b) => (b.review_count ? b.rating : -1) - (a.review_count ? a.rating : -1))
  }
  if (sort === 'name') return [...list].sort((a, b) => (a.business_name ?? a.name).localeCompare(b.business_name ?? b.name))
  return list
}

export function VendorsList() {
  const { t } = useDesign()
  const [filters, setFilters] = useState<FilterValue>({ sort: 'recommended' })
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setTerm(input.trim()), DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [input])

  const searching = term.length >= 2
  const browse = useVendors(filters)
  const found = useSearch(searching ? term : '', 'vendors')
  const source = searching ? found : browse
  const vendors = useMemo(
    () => ordered((searching ? found.data?.vendors : browse.data?.items) ?? [], filters.sort),
    [searching, found.data, browse.data, filters.sort],
  )
  const active = Boolean(filters.state || filters.lga || filters.nearLat != null)

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <BigTitle title="Stores" />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: EDGE }}>
          <SearchBar value={input} onChangeText={setInput} placeholder="Search stores" />
        </View>
        {input.trim().length === 1 ? (
          <Txt variant="small" color="muted" style={{ paddingHorizontal: EDGE }}>Type one more character to start searching.</Txt>
        ) : null}
        <FilterRail
          value={filters}
          onChange={setFilters}
          onOpen={() => setOpen(true)}
          sortLabel={SORTS.find((s) => s.value === filters.sort)?.label}
          defaultSort="recommended"
        />
        {searching && active ? (
          <Txt variant="caption" color="muted" style={{ paddingHorizontal: EDGE }}>Store search covers every area; location filters apply when the search box is empty.</Txt>
        ) : null}

        <View style={styles.list}>
          {source.isLoading ? (
            [0, 1, 2].map((i) => <ShimmerBlock key={i} height={112} radius={18} />)
          ) : source.isError ? (
            <LoadFailed what="stores" onRetry={() => void source.refetch()} />
          ) : vendors.length === 0 ? (
            <EmptyBlock
              icon="store"
              title={searching ? 'No stores found' : active ? 'No stores here' : 'No stores yet'}
              text={searching ? 'Try another name or widen your search.' : active ? 'No sellers in that area yet. Try another place.' : 'Sellers will appear here once they join AVDAN.'}
              action={searching ? 'Clear search' : active ? 'Clear filters' : undefined}
              onAction={searching ? () => setInput('') : active ? () => setFilters({ sort: filters.sort }) : undefined}
            />
          ) : (
            vendors.map((v) => <StoreRow key={v.id} vendor={v} />)
          )}
        </View>
      </ScrollView>
      <FilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        value={filters}
        onApply={setFilters}
        sortOptions={SORTS}
        defaultSort="recommended"
        applyLabel="Show stores"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingBottom: 32, gap: 12 },
  list: { paddingHorizontal: EDGE, gap: 12 },
})
