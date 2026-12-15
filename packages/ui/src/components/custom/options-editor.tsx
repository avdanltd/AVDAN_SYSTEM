'use client'

import { useState } from 'react'
import { X } from 'lucide-react'

import { cn } from '../../lib/utils'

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

const chip = 'min-w-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors'
const chipOn = 'border-primary bg-primary text-primary-foreground'
const chipOff = 'border-border bg-background text-foreground hover:border-primary/60'
const field = 'h-9 rounded-md border border-input bg-background px-3 text-sm'

const TITLES: Record<OptionsKind, string> = {
  shoe: 'Shoe sizes, prices and stock',
  clothing: 'Clothing sizes, prices and stock',
  unit: 'Sizes or units, prices and stock',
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
  const [custom, setCustom] = useState('')
  const [colour, setColour] = useState('')
  const [common, setCommon] = useState('')
  const [error, setError] = useState('')

  const sizes = inOrder(Object.keys(value.rows).filter((k) => k !== ''))
  const options = inOrder([...new Set([...PRESETS[kind], ...sizes])])
  const colourKeys = value.colors.length > 0 ? value.colors : ['']
  // Colours with no sizes: one line of stock per colour.
  const lines = sizes.length > 0 ? sizes : value.colors.length > 0 ? [''] : []

  function blankRow(colors: string[]): OptionRow {
    return { price: null, qty: Object.fromEntries((colors.length > 0 ? colors : ['']).map((c) => [c, null])) }
  }

  function toggle(size: string) {
    const rows = { ...value.rows }
    if (size in rows) delete rows[size]
    else rows[size] = blankRow(value.colors)
    // Colour-only stock ("no size") gives way to sizes, and returns when the last size goes.
    delete rows['']
    if (value.colors.length > 0 && Object.keys(rows).length === 0) rows[''] = blankRow(value.colors)
    onChange({ ...value, rows })
  }

  function addCustom() {
    const size = custom.trim().replace(/\s+/g, ' ').toUpperCase()
    if (!size) return
    if (!SIZE_PATTERN.test(size)) {
      setError('Use something short, like 49, 4XL, 5KG or 2L.')
      return
    }
    if (!(size in value.rows)) onChange({ ...value, rows: { ...value.rows, [size]: blankRow(value.colors) } })
    setCustom('')
    setError('')
  }

  function addColour(raw: string) {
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
    const colors = [...value.colors, name]
    const rows: Record<string, OptionRow> = {}
    const labels = Object.keys(value.rows).length > 0 ? Object.keys(value.rows) : ['']
    for (const label of labels) {
      const row = value.rows[label] ?? blankRow(value.colors)
      // The first colour inherits a plain quantity the vendor already entered.
      const qty = value.colors.length === 0 ? { [name]: row.qty[''] ?? null } : { ...row.qty, [name]: null }
      rows[label] = { ...row, qty }
    }
    onChange({ colors, rows })
    setColour('')
    setError('')
  }

  function removeColour(name: string) {
    const colors = value.colors.filter((c) => c !== name)
    const rows: Record<string, OptionRow> = {}
    for (const [label, row] of Object.entries(value.rows)) {
      const rest = { ...row.qty }
      const first = rest[name] ?? null
      delete rest[name]
      rows[label] = { ...row, qty: colors.length === 0 ? { '': first } : rest }
    }
    if (colors.length === 0 && rows[''] !== undefined) delete rows['']
    onChange({ colors, rows })
  }

  function setPrice(label: string, price: number | null) {
    const row = value.rows[label] ?? blankRow(value.colors)
    onChange({ ...value, rows: { ...value.rows, [label]: { ...row, price } } })
  }

  function setQty(label: string, key: string, qty: number | null) {
    const row = value.rows[label] ?? blankRow(value.colors)
    onChange({ ...value, rows: { ...value.rows, [label]: { ...row, qty: { ...row.qty, [key]: qty } } } })
  }

  function fillPrices() {
    const price = toNaira(common)
    if (price === null) return
    const rows = Object.fromEntries(Object.entries(value.rows).map(([l, r]) => [l, { ...r, price }]))
    onChange({ ...value, rows })
  }

  return (
    <div className="space-y-4 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-semibold text-foreground">{TITLES[kind]}</p>
        <p className="text-xs text-muted-foreground">
          Tick each size or unit you sell. Every one has its own price. Add colours if it comes in more than one.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {options.map((size) => (
          <button
            key={size}
            type="button"
            role="checkbox"
            aria-checked={size in value.rows}
            onClick={() => toggle(size)}
            className={cn(chip, size in value.rows ? chipOn : chipOff)}
          >
            {size in value.rows ? `✓ ${size}` : size}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addCustom()
            }
          }}
          maxLength={15}
          placeholder="Other, e.g. 49, 4XL, 3.5KG"
          aria-label="Add another size or unit"
          className={cn(field, 'min-w-0 flex-1')}
        />
        <button type="button" onClick={addCustom} className={cn(chip, chipOff, 'py-1.5')}>
          Add
        </button>
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <p className="text-sm font-semibold text-foreground">
          Colours <span className="text-xs font-normal text-muted-foreground">(optional)</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {value.colors.map((c) => (
            <span key={c} className={cn(chip, chipOn, 'inline-flex items-center gap-1 py-1.5')}>
              {c}
              <button type="button" onClick={() => removeColour(c)} aria-label={`Remove colour ${c}`}>
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOUR_PRESETS.filter((c) => !value.colors.includes(c)).map((c) => (
            <button key={c} type="button" onClick={() => addColour(c)} className={cn(chip, chipOff, 'py-1')}>
              + {c}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={colour}
            onChange={(e) => setColour(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addColour(colour)
              }
            }}
            maxLength={20}
            placeholder="Other colour, e.g. Navy Blue"
            aria-label="Add another colour"
            className={cn(field, 'min-w-0 flex-1')}
          />
          <button type="button" onClick={() => addColour(colour)} className={cn(chip, chipOff, 'py-1.5')}>
            Add colour
          </button>
        </div>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}

      {lines.length > 0 && (
        <div className="space-y-3 border-t border-border pt-3">
          {sizes.length > 1 && (
            <div className="flex items-center gap-2">
              <input
                inputMode="decimal"
                value={common}
                onChange={(e) => setCommon(e.target.value)}
                placeholder="Same price for all (₦)"
                aria-label="Same price for every size"
                className={cn(field, 'min-w-0 flex-1')}
              />
              <button type="button" onClick={fillPrices} className={cn(chip, chipOff, 'py-1.5')}>
                Apply to all
              </button>
            </div>
          )}
          {lines.map((label) => {
            const row = value.rows[label] ?? blankRow(value.colors)
            return (
              <div key={label || 'plain'} className="space-y-2 rounded-md bg-muted/40 p-2">
                <div className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-sm font-semibold text-foreground">{label || 'Stock'}</span>
                  {label !== '' && (
                    <input
                      inputMode="decimal"
                      value={row.price ?? ''}
                      onChange={(e) => setPrice(label, toNaira(e.target.value))}
                      placeholder="Price (₦)"
                      aria-label={`Price of ${label}`}
                      className={cn(field, 'min-w-0 flex-1')}
                    />
                  )}
                  {label !== '' && (
                    <button
                      type="button"
                      onClick={() => toggle(label)}
                      aria-label={`Remove ${label}`}
                      className="rounded-md p-2 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {colourKeys.map((key) => (
                    <label key={key || 'one'} className="flex items-center gap-2 text-xs text-muted-foreground">
                      {key !== '' && <span className="w-16 truncate">{key}</span>}
                      <input
                        inputMode="numeric"
                        value={row.qty[key] ?? ''}
                        onChange={(e) => setQty(label, key, toQuantity(e.target.value))}
                        placeholder="How many?"
                        aria-label={`Quantity of ${[label, key].filter(Boolean).join(' ')}`}
                        className={cn(field, 'min-w-0 flex-1')}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
          <p className="text-right text-sm font-semibold text-foreground">
            Total stock: {optionsTotal(value).toLocaleString('en-NG')}
          </p>
        </div>
      )}
    </div>
  )
}
