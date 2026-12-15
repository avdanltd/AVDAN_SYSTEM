import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import * as Location from 'expo-location'
import { lgasForState, NIGERIA_STATES } from '@avdan/types'
import { Btn, Chip, Icon, LinkBtn, Sheet, Txt, designLayout, toast, useDesign } from '@avdan/mobile'

import type { Category } from '../types'

const EDGE = designLayout.edge

export interface LocationValue {
  state?: string
  lga?: string
  nearLat?: number
  nearLng?: number
}

/** What a list can be narrowed or ordered by. `sort` is the list's own vocabulary. */
export interface FilterValue extends LocationValue {
  categoryId?: string
  sort?: string
}

export interface SortOption {
  value: string
  label: string
}

const isNear = (v: LocationValue) => v.nearLat != null && v.nearLng != null
const isActive = (v: FilterValue, defaultSort?: string) =>
  Boolean(v.state || v.lga || isNear(v) || v.categoryId || (v.sort && v.sort !== defaultSort))

/** Asks for the device position only when the customer taps Near me; denial leaves State and LGA. */
function useNearMe() {
  const [locating, setLocating] = useState(false)
  async function locate(): Promise<{ lat: number; lng: number } | null> {
    setLocating(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        toast.error('Location is off', 'Choose a State and local government instead, or allow location access.')
        return null
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      return { lat: pos.coords.latitude, lng: pos.coords.longitude }
    } catch {
      toast.error('Could not get your location', 'Choose a State and local government instead.')
      return null
    } finally {
      setLocating(false)
    }
  }
  return { locating, locate }
}

/**
 * The chip rail under a list header: Filters, then Near me / State / LGA (and any category or
 * sort that is on, each removable with its x). State and LGA open the filter sheet; Near me asks
 * for the position straight away.
 */
export function FilterRail({
  value,
  onChange,
  onOpen,
  categoryName,
  sortLabel,
  defaultSort,
  hideSort,
}: {
  value: FilterValue
  onChange: (next: FilterValue) => void
  onOpen: () => void
  categoryName?: string
  sortLabel?: string
  defaultSort?: string
  hideSort?: boolean
}) {
  const near = isNear(value)
  const { locating, locate } = useNearMe()
  const active = isActive(value, defaultSort)
  const toggleNear = async () => {
    if (near) {
      onChange({ ...value, nearLat: undefined, nearLng: undefined })
      return
    }
    const here = await locate()
    if (here) onChange({ ...value, nearLat: here.lat, nearLng: here.lng })
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} keyboardShouldPersistTaps="handled">
      <Chip label="Filters" icon="filter" selected={active} onPress={onOpen} />
      <Chip label={locating ? 'Locating…' : near ? 'Near me ×' : 'Near me'} icon="locate" selected={near} disabled={locating} onPress={toggleNear} accessibilityLabel={near ? 'Remove Near me filter' : 'Near me'} />
      <Chip
        label={value.state ? `${value.state} ×` : 'State'}
        selected={!!value.state}
        onPress={value.state ? () => onChange({ ...value, state: undefined, lga: undefined }) : onOpen}
        accessibilityLabel={value.state ? `Remove ${value.state} filter` : 'Choose a state'}
      />
      <Chip
        label={value.lga ? `${value.lga} ×` : 'LGA'}
        selected={!!value.lga}
        disabled={!value.state}
        onPress={value.lga ? () => onChange({ ...value, lga: undefined }) : onOpen}
        accessibilityLabel={value.lga ? `Remove ${value.lga} filter` : 'Choose a local government'}
      />
      {value.categoryId && categoryName ? (
        <Chip label={`${categoryName} ×`} selected onPress={() => onChange({ ...value, categoryId: undefined })} accessibilityLabel={`Remove ${categoryName} filter`} />
      ) : null}
      {!hideSort && value.sort && value.sort !== defaultSort && sortLabel ? (
        <Chip label={`${sortLabel} ×`} selected onPress={() => onChange({ ...value, sort: defaultSort })} accessibilityLabel={`Remove ${sortLabel} sort`} />
      ) : null}
    </ScrollView>
  )
}

function Heading({ children }: { children: string }) {
  return <Txt variant="title" accessibilityRole="header">{children}</Txt>
}

/**
 * Filter sheet. Edits stay in a draft until Apply; Reset clears everything the list supports.
 * State and LGA are picked from lists inside the same sheet, so the sheet never stacks.
 */
export function FilterSheet(props: FilterSheetProps) {
  // Mounted only while open, so every opening starts from the applied values.
  return props.visible ? <FilterSheetBody {...props} /> : null
}

interface FilterSheetProps {
  visible: boolean
  onClose: () => void
  value: FilterValue
  onApply: (next: FilterValue) => void
  /** Top-level categories; leave out where the category is already fixed. */
  categories?: Category[]
  sortOptions?: SortOption[]
  defaultSort?: string
  /** "Show products", "Show stores". */
  applyLabel: string
}

function FilterSheetBody({
  visible,
  onClose,
  value,
  onApply,
  categories,
  sortOptions,
  defaultSort,
  applyLabel,
}: FilterSheetProps) {
  const { t, touch } = useDesign()
  const [draft, setDraft] = useState<FilterValue>(value)
  const [picking, setPicking] = useState<'state' | 'lga' | null>(null)
  const { locating, locate } = useNearMe()

  const near = isNear(draft)
  const toggleNear = async () => {
    if (near) {
      setDraft((d) => ({ ...d, nearLat: undefined, nearLng: undefined }))
      return
    }
    const here = await locate()
    if (here) setDraft((d) => ({ ...d, nearLat: here.lat, nearLng: here.lng }))
  }

  if (picking) {
    const options: readonly string[] = picking === 'state' ? NIGERIA_STATES : draft.state ? lgasForState(draft.state) : []
    const current = picking === 'state' ? draft.state : draft.lga
    const choose = (next: string | undefined) => {
      setDraft((d) => (picking === 'state' ? { ...d, state: next, lga: next === d.state ? d.lga : undefined } : { ...d, lga: next }))
      setPicking(null)
    }
    return (
      <Sheet visible={visible} title={picking === 'state' ? 'Choose a state' : 'Choose a local government'} onClose={onClose}>
        <View style={{ gap: 4 }}>
          <LinkBtn label="Back to filters" onPress={() => setPicking(null)} />
          {['All', ...options].map((o) => {
            const on = (o === 'All' && !current) || o === current
            return (
              <Pressable
                key={o}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => choose(o === 'All' ? undefined : o)}
                style={[styles.option, { minHeight: Math.max(48, touch), borderBottomColor: t.line }]}
              >
                <Txt bold={on} color={on ? 'blue' : 'ink'} style={{ flex: 1 }}>{o}</Txt>
                {on ? <Icon name="check" size={18} color={t.blue} /> : null}
              </Pressable>
            )
          })}
        </View>
      </Sheet>
    )
  }

  return (
    <Sheet visible={visible} title="Filters" onClose={onClose}>
      <View style={{ gap: 12 }}>
        <Heading>Location</Heading>
        <View style={styles.wrap}>
          <Chip label={locating ? 'Locating…' : 'Near me'} icon="locate" selected={near} disabled={locating} onPress={toggleNear} />
          <Chip label={draft.state ?? 'State'} selected={!!draft.state} onPress={() => setPicking('state')} accessibilityLabel={draft.state ? `State: ${draft.state}` : 'Choose a state'} />
          <Chip label={draft.lga ?? 'LGA'} selected={!!draft.lga} disabled={!draft.state} onPress={() => setPicking('lga')} accessibilityLabel={draft.lga ? `Local government: ${draft.lga}` : 'Choose a local government'} />
        </View>
        {!draft.state ? <Txt variant="caption" color="muted">Choose a state first to narrow by local government.</Txt> : null}
      </View>

      {categories && categories.length > 0 ? (
        <View style={{ gap: 12 }}>
          <Heading>Category</Heading>
          <View style={styles.wrap}>
            <Chip label="All" selected={!draft.categoryId} onPress={() => setDraft((d) => ({ ...d, categoryId: undefined }))} />
            {categories.map((c) => (
              <Chip key={c.id} label={c.name} selected={draft.categoryId === c.id} onPress={() => setDraft((d) => ({ ...d, categoryId: c.id }))} />
            ))}
          </View>
        </View>
      ) : null}

      {sortOptions && sortOptions.length > 0 ? (
        <View style={{ gap: 12 }}>
          <Heading>Sort by</Heading>
          <View style={styles.wrap}>
            {sortOptions.map((o) => (
              <Chip key={o.value} label={o.label} selected={(draft.sort ?? defaultSort) === o.value} onPress={() => setDraft((d) => ({ ...d, sort: o.value }))} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Btn label="Reset" variant="secondary" style={{ flex: 1 }} onPress={() => setDraft({ sort: defaultSort })} />
        <Btn
          label={applyLabel}
          style={{ flex: 1.4 }}
          onPress={() => {
            onApply(draft)
            onClose()
          }}
        />
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  rail: { gap: 8, paddingHorizontal: EDGE, paddingVertical: 2, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  actions: { flexDirection: 'row', gap: 12, paddingBottom: 6 },
})
