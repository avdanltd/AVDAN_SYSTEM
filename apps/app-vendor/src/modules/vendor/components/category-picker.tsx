import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Icon, LinkBtn, SearchBar, Txt, useDesign } from '@avdan/mobile'

import { categoryOptions } from '../lib/product-status'
import type { Category } from '../types'
import { EditSheet } from './edit-sheet'

interface Props {
  visible: boolean
  categories: Category[]
  value: string
  onSelect: (id: string) => void
  onClose: () => void
}

/**
 * Two-level category chooser, like web-vendor: pick a main category, then (when it has them) one
 * of its sub-categories, or the main category itself. Typing in the search box flattens both
 * levels into one list of "Main › Sub" matches.
 */
export function CategoryPicker({ visible, categories, value, onSelect, onClose }: Props) {
  const { t } = useDesign()
  const [parentId, setParentId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const tops = useMemo(() => categories.filter((c) => !c.parent_id), [categories])
  const childrenOf = (id: string) => categories.filter((c) => c.parent_id === id)
  const parent = parentId ? categories.find((c) => c.id === parentId) ?? null : null
  const q = query.trim().toLowerCase()
  const matches = useMemo(() => (q ? categoryOptions(categories).filter((o) => o.label.toLowerCase().includes(q)) : []), [categories, q])

  const close = () => {
    setParentId(null)
    setQuery('')
    onClose()
  }
  const pick = (id: string) => {
    onSelect(id)
    setParentId(null)
    setQuery('')
  }
  // The row to highlight: a sub-category marks its main category too.
  const selected = categories.find((c) => c.id === value)
  const selectedTop = selected?.parent_id ?? selected?.id

  const Row = ({ label, on, chevron, onPress }: { label: string; on: boolean; chevron: boolean; onPress: () => void }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={chevron ? `${label}, has sub-categories` : label}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: t.line }]}
    >
      <Txt bold={on} style={{ flex: 1, color: on ? t.blue : t.ink }}>{label}</Txt>
      {on && !chevron ? <Icon name="check" size={18} color={t.blue} /> : <Icon name="right" size={18} color={t.ink} />}
    </Pressable>
  )

  return (
    <EditSheet visible={visible} title={parent ? parent.name : 'Choose category'} onClose={close}>
      {parent ? (
        <View style={{ alignItems: 'flex-start' }}>
          <LinkBtn label="All categories" onPress={() => setParentId(null)} />
        </View>
      ) : (
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search categories" />
      )}
      <View>
        {q ? (
          matches.length === 0 ? (
            <Txt color="muted">No category matches “{query.trim()}”.</Txt>
          ) : (
            matches.map((o) => <Row key={o.id} label={o.label} on={o.id === value} chevron={false} onPress={() => pick(o.id)} />)
          )
        ) : parent ? (
          <>
            <Row label={`${parent.name} (main category)`} on={parent.id === value} chevron={false} onPress={() => pick(parent.id)} />
            {childrenOf(parent.id).map((c) => (
              <Row key={c.id} label={c.name} on={c.id === value} chevron={false} onPress={() => pick(c.id)} />
            ))}
          </>
        ) : (
          tops.map((c) => {
            const hasKids = childrenOf(c.id).length > 0
            return (
              <Row
                key={c.id}
                label={c.name}
                on={c.id === selectedTop}
                chevron={hasKids}
                onPress={() => (hasKids ? setParentId(c.id) : pick(c.id))}
              />
            )
          })
        )}
      </View>
    </EditSheet>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1 },
})
