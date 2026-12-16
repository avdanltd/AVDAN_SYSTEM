import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import {
  Btn,
  Chip,
  Field,
  Notice,
  SquareBtn,
  Txt,
  optionsTotal,
  useDesign,
  type OptionRow,
  type OptionsDraft,
  type OptionsKind,
} from '@avdan/mobile'

/*
 * Design-system UI over the shared OptionsDraft model (packages/mobile options-editor). The data
 * shape, and the rules for turning it into the API payload (optionsPayload), are the shared ones
 * so per-size price and size|colour stock are persisted exactly as before. Only the screen is new.
 * The presets and ordering below mirror that file; change both together.
 */

const MAX_COLOURS = 12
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
const inOrder = (sizes: string[]) => [...sizes].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
const titleCase = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
const toQuantity = (s: string): number | null => {
  const digits = s.replace(/\D/g, '').slice(0, 5)
  return digits === '' ? null : Number(digits)
}
const toNaira = (s: string): number | null => {
  const cleaned = s.replace(/[^\d.]/g, '')
  if (cleaned === '' || cleaned === '.') return null
  const n = Number(cleaned)
  return Number.isNaN(n) ? null : n
}

const blankRow = (cols: string[]): OptionRow => ({
  price: null,
  qty: Object.fromEntries((cols.length > 0 ? cols : ['']).map((c) => [c, null])),
})

export function ProductOptions({
  kind,
  value,
  onChange,
  error,
  locked,
}: {
  kind: OptionsKind
  value: OptionsDraft
  onChange: (next: OptionsDraft) => void
  error?: string
  /** Platform-deal products keep their prices; sizes and stock can still change. */
  locked?: boolean
}) {
  const { t } = useDesign()
  const [custom, setCustom] = useState('')
  const [colour, setColour] = useState('')
  const [common, setCommon] = useState('')
  const [problem, setProblem] = useState('')

  const sizes = inOrder(Object.keys(value.rows).filter((k) => k !== ''))
  const options = inOrder([...new Set([...PRESETS[kind], ...sizes])])
  const colourKeys = value.colors.length > 0 ? value.colors : ['']
  const lines = sizes.length > 0 ? sizes : value.colors.length > 0 ? [''] : []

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
      setProblem('Use something short, like 49, 4XL, 5KG or 2L.')
      return
    }
    if (size in value.rows) {
      setProblem(`${size} is already added.`)
      return
    }
    const rows = { ...value.rows, [size]: blankRow(value.colors) }
    delete rows['']
    onChange({ ...value, rows })
    setCustom('')
    setProblem('')
  }

  const addColour = (raw: string) => {
    const name = titleCase(raw)
    if (!name) return
    if (!COLOUR_PATTERN.test(name)) {
      setProblem('Use a short colour name, like Red or Navy Blue.')
      return
    }
    if (value.colors.some((c) => c.toLowerCase() === name.toLowerCase())) {
      setProblem(`${name} is already added.`)
      return
    }
    if (value.colors.length >= MAX_COLOURS) {
      setProblem(`At most ${MAX_COLOURS} colours.`)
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
    setProblem('')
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
      <Txt bold style={{ fontSize: 16 }}>Sizes / units (optional)</Txt>
      <Txt variant="small" color="muted">
        Add the sizes or pack units customers can choose. Each one has its own price and stock.
      </Txt>
      <View style={styles.wrap}>
        {options.map((s) => (
          <Chip key={s} label={s} selected={s in value.rows} onPress={() => toggle(s)} accessibilityLabel={`Size ${s}`} />
        ))}
      </View>
      <View style={styles.addRow}>
        <View style={styles.flex}>
          <Field
            value={custom}
            onChangeText={setCustom}
            onSubmitEditing={addCustom}
            maxLength={15}
            placeholder="Custom size or unit, e.g. 49, 3.5KG"
            autoCapitalize="characters"
            returnKeyType="done"
          />
        </View>
        <Btn label="Add" variant="secondary" onPress={addCustom} />
      </View>

      <Txt bold style={{ fontSize: 16, marginTop: 6 }}>Colours (optional)</Txt>
      <View style={styles.wrap}>
        {value.colors.map((c) => (
          <Chip key={c} label={`${c}  ×`} selected onPress={() => removeColour(c)} accessibilityLabel={`Remove colour ${c}`} />
        ))}
        {COLOUR_PRESETS.filter((c) => !value.colors.includes(c)).map((c) => (
          <Chip key={c} label={`+ ${c}`} onPress={() => addColour(c)} accessibilityLabel={`Add colour ${c}`} />
        ))}
      </View>
      <View style={styles.addRow}>
        <View style={styles.flex}>
          <Field
            value={colour}
            onChangeText={setColour}
            onSubmitEditing={() => addColour(colour)}
            maxLength={20}
            placeholder="Other colour, e.g. Navy Blue"
            returnKeyType="done"
          />
        </View>
        <Btn label="Add" variant="secondary" onPress={() => addColour(colour)} />
      </View>
      {problem ? <Txt variant="small" color="red" accessibilityLiveRegion="polite">{problem}</Txt> : null}

      {locked && sizes.length > 0 ? (
        <Notice icon="info">This product is on a platform deal. AVDAN manages its price, so size prices are read-only.</Notice>
      ) : sizes.length > 1 ? (
        <View style={styles.addRow}>
          <View style={styles.flex}>
            <Field value={common} onChangeText={setCommon} keyboardType="decimal-pad" placeholder="Same price for all (₦)" />
          </View>
          <Btn label="Apply" variant="secondary" onPress={fillPrices} />
        </View>
      ) : null}

      {lines.map((label) => {
        const row = value.rows[label] ?? blankRow(value.colors)
        return (
          <View key={label || 'plain'} style={[styles.card, { borderColor: t.line }]}>
            <View style={styles.cardHead}>
              <Txt bold style={styles.flex}>{label ? `Size ${label}` : 'Stock by colour'}</Txt>
              {label !== '' ? <SquareBtn icon="x" label={`Remove ${label}`} size={18} onPress={() => toggle(label)} /> : null}
            </View>
            {label !== '' ? (
              <Field
                label="Price (₦)"
                value={row.price === null ? '' : String(row.price)}
                onChangeText={(v) => setPrice(label, toNaira(v))}
                keyboardType="decimal-pad"
                editable={!locked}
                placeholder="e.g. 4500"
                accessibilityLabel={`Price of ${label}`}
              />
            ) : null}
            {colourKeys.map((key) => (
              <Field
                key={key || 'one'}
                label={key ? `Stock · ${key}` : 'Stock'}
                value={row.qty[key] === null || row.qty[key] === undefined ? '' : String(row.qty[key])}
                onChangeText={(v) => setQty(label, key, toQuantity(v))}
                keyboardType="number-pad"
                placeholder="How many? (0 if sold out)"
                accessibilityLabel={`Quantity of ${[label, key].filter(Boolean).join(' ')}`}
              />
            ))}
          </View>
        )
      })}
      {lines.length > 0 ? <Txt bold style={{ alignSelf: 'flex-end' }}>{`Total stock: ${optionsTotal(value)}`}</Txt> : null}
      {error ? <Txt variant="small" color="red" accessibilityLiveRegion="polite">{error}</Txt> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  card: { gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
})
