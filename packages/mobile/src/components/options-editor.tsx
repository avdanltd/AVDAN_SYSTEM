import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { X } from 'lucide-react-native'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'

// The data helpers below mirror packages/ui/src/components/custom/options-editor.tsx: that file
// is web-only (Tailwind), so the pure logic is repeated here. Change both together.

/** What the vendor offers: shoe or clothing sizes, or units (kg, litres…) for everything else. */
export type OptionsKind = 'shoe' | 'clothing' | 'unit'

/** One size or unit. `qty` is keyed by colour, or '' when the product has no colours. */
export interface OptionRow {
  /** Naira the vendor enters; null until typed. */
  price: number | null
  qty: Record<string, number | null>
}

export interface OptionsDraft {
  colors: string[]
  /** Keyed by size or unit label. The key '' is "no size" (colours only). */
  rows: Record<string, OptionRow>
}

export interface OptionsFields {
  sizes?: string[]
  size_stock?: Record<string, number>
  colors?: string[]
  variant_stock?: Record<string, number>
  /** The vendor's own price per size, in kobo. */
  size_prices?: Record<string, number>
}

export const MAX_COLOURS = 12
const PRESETS: Record<OptionsKind, string[]> = {
  shoe: Array.from({ length: 14 }, (_, i) => String(35 + i)),
  clothing: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  unit: ['250G', '500G', '1KG', '2KG', '5KG', '10KG', '500ML', '1L', '2L', '5L', '25L'],
}
const COLOUR_PRESETS = ['Black', 'White', 'Red', 'Blue', 'Green', 'Yellow', 'Brown', 'Grey', 'Pink', 'Purple', 'Orange']
const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '4XL', '5XL']
const AMOUNT = /^(\d+(?:\.\d+)?) ?(KG|G|L|ML)$/
const BASE: Record<string, number> = { G: 1, KG: 1000, ML: 1, L: 1000 }
const SIZE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ./-]{0,14}$/
const COLOUR_PATTERN = /^[A-Za-z][A-Za-z &/-]{0,19}$/

function rank(size: string): number {
  const letter = LETTERS.indexOf(size)
  if (letter >= 0) return letter
  const amount = AMOUNT.exec(size)
  if (amount) return 1_000 + Number(amount[1]) * (BASE[amount[2] ?? ''] ?? 1)
  const n = Number(size)
  return Number.isNaN(n) ? 10_000_000 : 100 + n
}
function inOrder(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
}
function titleCase(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
}
function toQuantity(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 5)
  return digits === '' ? null : Number(digits)
}
function toNaira(text: string): number | null {
  const cleaned = text.replace(/[^\d.]/g, '')
  if (cleaned === '' || cleaned === '.') return null
  const n = Number(cleaned)
  return Number.isNaN(n) ? null : n
}

export function emptyOptions(): OptionsDraft {
  return { colors: [], rows: {} }
}

/** The draft for an existing product. Sizes saved before per-size stock start with no quantity. */
export function optionsDraftFrom(p: OptionsFields = {}): OptionsDraft {
  const colors = p.colors ?? []
  const labels = new Set<string>(p.sizes ?? [])
  if (colors.length > 0) {
    for (const key of Object.keys(p.variant_stock ?? {})) labels.add(key.split('|')[0] ?? '')
  }
  const rows: Record<string, OptionRow> = {}
  for (const label of labels) {
    const qty: Record<string, number | null> = {}
    if (colors.length > 0) {
      for (const c of colors) qty[c] = p.variant_stock?.[`${label}|${c}`] ?? null
    } else {
      qty[''] = p.size_stock?.[label] ?? null
    }
    const kobo = p.size_prices?.[label]
    rows[label] = { price: kobo === undefined ? null : kobo / 100, qty }
  }
  return { colors, rows }
}

export function optionsTotal(d: OptionsDraft): number {
  return Object.values(d.rows).reduce(
    (sum, row) => sum + Object.values(row.qty).reduce<number>((s, n) => s + (n ?? 0), 0),
    0,
  )
}

/** True when stock is counted by size or colour rather than as one number. */
export function hasOptions(d: OptionsDraft): boolean {
  return d.colors.length > 0 || Object.keys(d.rows).some((k) => k !== '')
}

export interface OptionsPayload {
  /** Set while something is still missing; nothing else is then meaningful. */
  error?: string
  colors?: string[]
  size_stock?: Record<string, number>
  variant_stock?: Record<string, number>
  size_prices?: Record<string, number>
}

/** The fields to send, or the message to show while something is still missing. */
export function optionsPayload(d: OptionsDraft): OptionsPayload {
  const labels = Object.keys(d.rows).filter((k) => k !== '')
  const out: OptionsPayload = {}
  if (d.colors.length > 0) {
    const variant: Record<string, number> = {}
    const keys = Object.keys(d.rows).length > 0 ? Object.keys(d.rows) : ['']
    for (const label of keys) {
      for (const colour of d.colors) {
        const n = d.rows[label]?.qty[colour] ?? null
        if (n === null) return { error: 'Enter how many you have of every size and colour (0 if sold out).' }
        variant[`${label}|${colour}`] = n
      }
    }
    out.colors = d.colors
    out.variant_stock = variant
  } else if (labels.length > 0) {
    const stock: Record<string, number> = {}
    for (const label of labels) {
      const n = d.rows[label]?.qty[''] ?? null
      if (n === null) return { error: 'Enter how many you have of every ticked size (0 if sold out).' }
      stock[label] = n
    }
    out.size_stock = stock
  }
  if (labels.length > 0) {
    const prices: Record<string, number> = {}
    for (const label of labels) {
      const price = d.rows[label]?.price ?? null
      if (price === null || price <= 0) return { error: `Enter a price for ${label}.` }
      prices[label] = Math.round(price * 100)
    }
    out.size_prices = prices
  }
  return out
}

function Chip({
  label,
  on,
  onPress,
  role = 'checkbox',
  a11y,
}: {
  label: string
  on: boolean
  onPress: () => void
  role?: 'checkbox' | 'button'
  a11y?: string
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: on } : undefined}
      accessibilityLabel={a11y}
      style={[
        styles.box,
        { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.border },
      ]}
    >
      <Text style={[styles.boxText, { color: on ? colors.primaryForeground : colors.foreground }]}>
        {on && role === 'checkbox' ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  )
}

/**
 * Sizes or units, colours, and for each size its own price and how many are in stock (per colour
 * when the product comes in colours).
 */
export function OptionsEditor({
  kind,
  value,
  onChange,
}: {
  kind: OptionsKind
  value: OptionsDraft
  onChange: (next: OptionsDraft) => void
}) {
  const { colors } = useTheme()
  const [custom, setCustom] = useState('')
  const [colour, setColour] = useState('')
  const [common, setCommon] = useState('')
  const [error, setError] = useState('')

  const sizes = inOrder(Object.keys(value.rows).filter((k) => k !== ''))
  const options = inOrder([...new Set([...PRESETS[kind], ...sizes])])
  const colourKeys = value.colors.length > 0 ? value.colors : ['']
  const lines = sizes.length > 0 ? sizes : value.colors.length > 0 ? [''] : []
  const inputColors = { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }

  const blankRow = (cols: string[]): OptionRow => ({
    price: null,
    qty: Object.fromEntries((cols.length > 0 ? cols : ['']).map((c) => [c, null])),
  })

  const toggle = (size: string) => {
    const rows = { ...value.rows }
    if (size in rows) delete rows[size]
    else rows[size] = blankRow(value.colors)
    // Colour-only stock ("no size") gives way to sizes, and returns when the last size goes.
    delete rows['']
    if (value.colors.length > 0 && Object.keys(rows).length === 0) rows[''] = blankRow(value.colors)
    onChange({ ...value, rows })
  }

  const addCustom = () => {
    const size = custom.trim().replace(/\s+/g, ' ').toUpperCase()
    if (!size) return
    if (!SIZE_PATTERN.test(size)) {
      setError('Use something short, like 49, 4XL, 5KG or 2L.')
      return
    }
    if (!(size in value.rows)) {
      const rows = { ...value.rows, [size]: blankRow(value.colors) }
      delete rows['']
      onChange({ ...value, rows })
    }
    setCustom('')
    setError('')
  }

  const addColour = (raw: string) => {
    const name = titleCase(raw)
    if (!name) return
    if (!COLOUR_PATTERN.test(name)) {
      setError('Use a short colour name, like Red or Navy Blue.')
      return
    }
    if (value.colors.some((c) => c.toLowerCase() === name.toLowerCase())) return
    if (value.colors.length >= MAX_COLOURS) {
      setError(`At most ${MAX_COLOURS} colours.`)
      return
    }
    const rows: Record<string, OptionRow> = {}
    const labels = Object.keys(value.rows).length > 0 ? Object.keys(value.rows) : ['']
    for (const label of labels) {
      const row = value.rows[label] ?? blankRow(value.colors)
      const qty = value.colors.length === 0 ? { [name]: row.qty[''] ?? null } : { ...row.qty, [name]: null }
      rows[label] = { ...row, qty }
    }
    onChange({ colors: [...value.colors, name], rows })
    setColour('')
    setError('')
  }

  const removeColour = (name: string) => {
    const cols = value.colors.filter((c) => c !== name)
    const rows: Record<string, OptionRow> = {}
    for (const [label, row] of Object.entries(value.rows)) {
      const rest = { ...row.qty }
      const first = rest[name] ?? null
      delete rest[name]
      rows[label] = { ...row, qty: cols.length === 0 ? { '': first } : rest }
    }
    if (cols.length === 0 && rows[''] !== undefined) delete rows['']
    onChange({ colors: cols, rows })
  }

  const setPrice = (label: string, price: number | null) => {
    const row = value.rows[label] ?? blankRow(value.colors)
    onChange({ ...value, rows: { ...value.rows, [label]: { ...row, price } } })
  }

  const setQty = (label: string, key: string, qty: number | null) => {
    const row = value.rows[label] ?? blankRow(value.colors)
    onChange({ ...value, rows: { ...value.rows, [label]: { ...row, qty: { ...row.qty, [key]: qty } } } })
  }

  const fillPrices = () => {
    const price = toNaira(common)
    if (price === null) return
    onChange({ ...value, rows: Object.fromEntries(Object.entries(value.rows).map(([l, r]) => [l, { ...r, price }])) })
  }

  return (
    <View style={styles.group}>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
        Tick each size or unit you sell. Every one has its own price. Add colours if it comes in more than one.
      </Text>
      <View style={styles.row}>
        {options.map((size) => (
          <Chip key={size} label={size} on={size in value.rows} onPress={() => toggle(size)} a11y={`Size ${size}`} />
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          value={custom}
          onChangeText={setCustom}
          onSubmitEditing={addCustom}
          maxLength={15}
          placeholder="Other, e.g. 49, 4XL, 3.5KG"
          placeholderTextColor={colors.subtleForeground}
          autoCapitalize="characters"
          returnKeyType="done"
          style={[styles.input, inputColors]}
        />
        <Pressable onPress={addCustom} accessibilityRole="button" style={[styles.add, { borderColor: colors.primary }]}>
          <Text style={[styles.boxText, { color: colors.primary }]}>Add</Text>
        </Pressable>
      </View>

      <Text style={[styles.label, { color: colors.foreground }]}>Colours (optional)</Text>
      <View style={styles.row}>
        {value.colors.map((c) => (
          <Pressable
            key={c}
            onPress={() => removeColour(c)}
            accessibilityLabel={`Remove colour ${c}`}
            style={[styles.box, styles.colourOn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Text style={[styles.boxText, { color: colors.primaryForeground }]}>{c}</Text>
            <X size={14} color={colors.primaryForeground} />
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {COLOUR_PRESETS.filter((c) => !value.colors.includes(c)).map((c) => (
          <Chip key={c} label={`+ ${c}`} on={false} role="button" onPress={() => addColour(c)} />
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          value={colour}
          onChangeText={setColour}
          onSubmitEditing={() => addColour(colour)}
          maxLength={20}
          placeholder="Other colour, e.g. Navy Blue"
          placeholderTextColor={colors.subtleForeground}
          returnKeyType="done"
          style={[styles.input, inputColors]}
        />
        <Pressable onPress={() => addColour(colour)} accessibilityRole="button" style={[styles.add, { borderColor: colors.primary }]}>
          <Text style={[styles.boxText, { color: colors.primary }]}>Add colour</Text>
        </Pressable>
      </View>
      {error ? <Text style={[styles.hint, { color: colors.destructive }]}>{error}</Text> : null}

      {sizes.length > 1 ? (
        <View style={styles.addRow}>
          <TextInput
            value={common}
            onChangeText={setCommon}
            keyboardType="decimal-pad"
            placeholder="Same price for all (₦)"
            placeholderTextColor={colors.subtleForeground}
            style={[styles.input, inputColors]}
          />
          <Pressable onPress={fillPrices} accessibilityRole="button" style={[styles.add, { borderColor: colors.primary }]}>
            <Text style={[styles.boxText, { color: colors.primary }]}>Apply to all</Text>
          </Pressable>
        </View>
      ) : null}

      {lines.map((label) => {
        const row = value.rows[label] ?? blankRow(value.colors)
        return (
          <View key={label || 'plain'} style={[styles.card, { borderColor: colors.border }]}>
            <View style={styles.stockRow}>
              <Text style={[styles.stockLabel, { color: colors.foreground }]}>{label || 'Stock'}</Text>
              {label !== '' ? (
                <TextInput
                  value={row.price === null ? '' : String(row.price)}
                  onChangeText={(t) => setPrice(label, toNaira(t))}
                  keyboardType="decimal-pad"
                  placeholder="Price (₦)"
                  placeholderTextColor={colors.subtleForeground}
                  accessibilityLabel={`Price of ${label}`}
                  style={[styles.input, inputColors]}
                />
              ) : null}
              {label !== '' ? (
                <Pressable onPress={() => toggle(label)} hitSlop={10} accessibilityLabel={`Remove ${label}`}>
                  <X size={18} color={colors.mutedForeground} />
                </Pressable>
              ) : null}
            </View>
            {colourKeys.map((key) => (
              <View key={key || 'one'} style={styles.stockRow}>
                {key !== '' ? <Text style={[styles.colourLabel, { color: colors.mutedForeground }]}>{key}</Text> : null}
                <TextInput
                  value={row.qty[key] === null || row.qty[key] === undefined ? '' : String(row.qty[key])}
                  onChangeText={(t) => setQty(label, key, toQuantity(t))}
                  keyboardType="number-pad"
                  placeholder="How many?"
                  placeholderTextColor={colors.subtleForeground}
                  accessibilityLabel={`Quantity of ${[label, key].filter(Boolean).join(' ')}`}
                  style={[styles.input, inputColors]}
                />
              </View>
            ))}
          </View>
        )
      })}
      {lines.length > 0 ? (
        <Text style={[styles.total, { color: colors.foreground }]}>Total stock: {optionsTotal(value)}</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  box: { minWidth: 48, minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  colourOn: { flexDirection: 'row', gap: spacing.xs },
  boxText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5 },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  hint: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17 },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: fonts.sans, fontSize: 14 },
  add: { minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.md },
  card: { gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stockLabel: { width: 56, fontFamily: fonts.sansSemiBold, fontSize: 14 },
  colourLabel: { width: 72, fontFamily: fonts.sans, fontSize: 12.5 },
  total: { alignSelf: 'flex-end', fontFamily: fonts.sansSemiBold, fontSize: 14 },
})
