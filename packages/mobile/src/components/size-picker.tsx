import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { X } from 'lucide-react-native'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'

export type SizeType = 'shoe' | 'clothing'
/** Units per size as the vendor types them; null = ticked but no quantity entered yet. */
export type SizeStockDraft = Record<string, number | null>

const PRESETS: Record<SizeType, string[]> = {
  shoe: Array.from({ length: 14 }, (_, i) => String(35 + i)),
  clothing: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
}
const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '4XL', '5XL']
const SIZE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ./-]{0,7}$/

function rank(size: string): number {
  const letter = LETTERS.indexOf(size)
  if (letter >= 0) return letter
  const n = Number(size)
  return Number.isNaN(n) ? 100_000 : 100 + n
}

/** XS to 5XL, then numbers ascending, then anything else. */
function inOrder(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
}

export function totalStock(draft: SizeStockDraft): number {
  return Object.values(draft).reduce<number>((sum, n) => sum + (n ?? 0), 0)
}

/** The draft for an existing product. Sizes saved before per-size stock start with no quantity. */
export function draftFrom(sizes: string[] = [], stock: Record<string, number> = {}): SizeStockDraft {
  return Object.fromEntries(sizes.map((s) => [s, stock[s] ?? null]))
}

/** The ticked sizes with their quantities, or null while any quantity is still missing. */
export function completeStock(draft: SizeStockDraft): Record<string, number> | null {
  const entries = Object.entries(draft)
  if (entries.some(([, n]) => n === null)) return null
  return Object.fromEntries(entries) as Record<string, number>
}

function toQuantity(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 5)
  return digits === '' ? null : Number(digits)
}

function SizeBox({
  label,
  selected,
  role,
  onPress,
  alert = false,
  soldOut = false,
}: {
  label: string
  selected: boolean
  role: 'checkbox' | 'radio'
  onPress: () => void
  alert?: boolean
  soldOut?: boolean
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={soldOut}
      accessibilityRole={role}
      accessibilityState={{ checked: selected, disabled: soldOut }}
      accessibilityLabel={soldOut ? `Size ${label}, sold out` : `Size ${label}`}
      style={[
        styles.box,
        soldOut && styles.soldOut,
        {
          backgroundColor: selected ? colors.primary : colors.card,
          borderColor: selected ? colors.primary : alert ? colors.destructive : colors.border,
        },
      ]}
    >
      <Text
        style={[
          styles.boxText,
          soldOut && styles.strike,
          { color: selected ? colors.primaryForeground : colors.foreground },
        ]}
      >
        {selected && role === 'checkbox' ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  )
}

/** The vendor ticks each size they sell, adds any not listed, and enters how many of each. */
export function SizeStockEditor({
  type,
  value,
  onChange,
}: {
  type: SizeType
  value: SizeStockDraft
  onChange: (next: SizeStockDraft) => void
}) {
  const { colors } = useTheme()
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')
  const selected = inOrder(Object.keys(value))
  const options = inOrder([...new Set([...PRESETS[type], ...selected])])

  const toggle = (size: string) => {
    const next = { ...value }
    if (size in next) delete next[size]
    else next[size] = null
    onChange(next)
  }

  const addCustom = () => {
    const size = custom.trim().replace(/\s+/g, ' ').toUpperCase()
    if (!size) return
    if (!SIZE_PATTERN.test(size)) {
      setError('Use something short, like 49, 4XL or UK 9.')
      return
    }
    if (!(size in value)) onChange({ ...value, [size]: null })
    setCustom('')
    setError('')
  }

  const inputColors = { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }

  return (
    <View style={styles.group}>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
        Tick every size you sell, then enter how many of each you have.
      </Text>
      <View style={styles.row}>
        {options.map((size) => (
          <SizeBox key={size} label={size} role="checkbox" selected={size in value} onPress={() => toggle(size)} />
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          value={custom}
          onChangeText={setCustom}
          onSubmitEditing={addCustom}
          maxLength={8}
          placeholder={type === 'shoe' ? 'Other size, e.g. UK 9' : 'Other size, e.g. 4XL'}
          placeholderTextColor={colors.subtleForeground}
          autoCapitalize="characters"
          returnKeyType="done"
          style={[styles.input, inputColors]}
        />
        <Pressable onPress={addCustom} accessibilityRole="button" style={[styles.add, { borderColor: colors.primary }]}>
          <Text style={[styles.boxText, { color: colors.primary }]}>Add size</Text>
        </Pressable>
      </View>
      {error ? <Text style={[styles.hint, { color: colors.destructive }]}>{error}</Text> : null}

      {selected.map((size) => (
        <View key={size} style={styles.stockRow}>
          <Text style={[styles.stockLabel, { color: colors.foreground }]}>{size}</Text>
          <TextInput
            value={value[size] === null || value[size] === undefined ? '' : String(value[size])}
            onChangeText={(text) => onChange({ ...value, [size]: toQuantity(text) })}
            keyboardType="number-pad"
            placeholder="How many?"
            placeholderTextColor={colors.subtleForeground}
            accessibilityLabel={`Quantity in size ${size}`}
            style={[styles.input, inputColors]}
          />
          <Pressable onPress={() => toggle(size)} hitSlop={10} accessibilityLabel={`Remove size ${size}`}>
            <X size={18} color={colors.mutedForeground} />
          </Pressable>
        </View>
      ))}
      {selected.length > 0 ? (
        <Text style={[styles.total, { color: colors.foreground }]}>Total stock: {totalStock(value)}</Text>
      ) : null}
    </View>
  )
}

/** The customer picks one of the sizes on offer; sold-out ones can't be picked. */
export function SizeChoice({
  sizes,
  stock,
  value,
  onChange,
  highlight = false,
}: {
  sizes: string[]
  /** Units left per size, when the product counts them. */
  stock?: Record<string, number>
  value: string | null
  onChange: (size: string) => void
  /** Draw attention after the customer tried to add without choosing. */
  highlight?: boolean
}) {
  const { colors } = useTheme()
  const missing = highlight && !value
  const left = value ? stock?.[value] : undefined
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: missing ? colors.destructive : colors.foreground }]}>
        {value ? `Size: ${value}${left !== undefined ? ` · ${left} left` : ''}` : 'Choose your size'}
      </Text>
      <View style={styles.row}>
        {sizes.map((size) => (
          <SizeBox
            key={size}
            label={size}
            role="radio"
            selected={value === size}
            alert={missing}
            soldOut={stock?.[size] === 0}
            onPress={() => onChange(size)}
          />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  box: { minWidth: 48, minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  boxText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5 },
  soldOut: { opacity: 0.4 },
  strike: { textDecorationLine: 'line-through' },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  hint: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17 },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: fonts.sans, fontSize: 14 },
  add: { minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.md },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stockLabel: { width: 56, fontFamily: fonts.sansSemiBold, fontSize: 14 },
  total: { alignSelf: 'flex-end', fontFamily: fonts.sansSemiBold, fontSize: 14 },
})
