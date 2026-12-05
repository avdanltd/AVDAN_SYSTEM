'use client'

import { useState } from 'react'
import { X } from 'lucide-react'

import { cn } from '../../lib/utils'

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

const chip =
  'min-w-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors'
const chipOn = 'border-primary bg-primary text-primary-foreground'
const chipOff = 'border-border bg-background text-foreground hover:border-primary/60'
const field = 'h-9 rounded-md border border-input bg-background px-3 text-sm'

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
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')
  const selected = inOrder(Object.keys(value))
  const options = inOrder([...new Set([...PRESETS[type], ...selected])])

  function toggle(size: string) {
    const next = { ...value }
    if (size in next) delete next[size]
    else next[size] = null
    onChange(next)
  }

  function addCustom() {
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

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-semibold text-foreground">
          {type === 'shoe' ? 'Shoe sizes and stock' : 'Clothing sizes and stock'}
        </p>
        <p className="text-xs text-muted-foreground">
          Tick every size you sell, then enter how many of each you have.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((size) => (
          <button
            key={size}
            type="button"
            role="checkbox"
            aria-checked={size in value}
            onClick={() => toggle(size)}
            className={cn(chip, size in value ? chipOn : chipOff)}
          >
            {size in value ? `✓ ${size}` : size}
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
          maxLength={8}
          placeholder={type === 'shoe' ? 'Other size, e.g. 49 or UK 9' : 'Other size, e.g. 4XL or 32'}
          aria-label="Add another size"
          className={cn(field, 'min-w-0 flex-1')}
        />
        <button type="button" onClick={addCustom} className={cn(chip, chipOff, 'py-1.5')}>
          Add size
        </button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}

      {selected.length > 0 && (
        <div className="space-y-2 border-t border-border pt-3">
          {selected.map((size) => (
            <div key={size} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-sm font-semibold text-foreground">{size}</span>
              <input
                inputMode="numeric"
                value={value[size] ?? ''}
                onChange={(e) => onChange({ ...value, [size]: toQuantity(e.target.value) })}
                placeholder="How many?"
                aria-label={`Quantity in size ${size}`}
                className={cn(field, 'min-w-0 flex-1')}
              />
              <button
                type="button"
                onClick={() => toggle(size)}
                aria-label={`Remove size ${size}`}
                className="rounded-md p-2 text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <p className="text-right text-sm font-semibold text-foreground">
            Total stock: {totalStock(value).toLocaleString('en-NG')}
          </p>
        </div>
      )}
    </div>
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
  const left = value ? stock?.[value] : undefined
  return (
    <div className="space-y-2">
      <p className={cn('text-sm font-medium', highlight && !value ? 'text-destructive' : 'text-foreground')}>
        {value ? `Size: ${value}` : 'Choose your size'}
        {left !== undefined && <span className="ml-2 text-muted-foreground">{left} left</span>}
      </p>
      <div role="radiogroup" aria-label="Size" className="flex flex-wrap gap-2">
        {sizes.map((size) => {
          const soldOut = stock?.[size] === 0
          return (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={value === size}
              aria-label={soldOut ? `Size ${size}, sold out` : `Size ${size}`}
              disabled={soldOut}
              onClick={() => onChange(size)}
              className={cn(
                chip,
                value === size ? chipOn : chipOff,
                highlight && !value && 'border-destructive',
                soldOut && 'cursor-not-allowed line-through opacity-40',
              )}
            >
              {size}
            </button>
          )
        })}
      </div>
    </div>
  )
}
