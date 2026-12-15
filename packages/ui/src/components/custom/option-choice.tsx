'use client'

import { cn } from '../../lib/utils'

/** The parts of a product the customer's size, unit and colour choice depends on. */
export interface OptionStock {
  sizes?: string[]
  colors?: string[]
  /** Units left per size, when the product counts them per size. */
  size_stock?: Record<string, number>
  /** Units left per "size|colour", when the product has colours. */
  variant_stock?: Record<string, number>
}

const variantKey = (size: string | null, color: string | null) => `${size ?? ''}|${color ?? ''}`

/**
 * Units of the current choice. A part not chosen yet counts every option for it, so a size is
 * sold out only when it is in every colour, and the other way round. Undefined = not counted.
 */
export function unitsLeft(p: OptionStock, size: string | null, color: string | null): number | undefined {
  const colors = p.colors ?? []
  if (colors.length === 0) return size && p.size_stock ? p.size_stock[size] : undefined
  const sizes = p.sizes ?? []
  const sizeOptions = sizes.length ? (size ? [size] : sizes) : [null]
  const colorOptions = color ? [color] : colors
  let total = 0
  for (const s of sizeOptions) for (const c of colorOptions) total += p.variant_stock?.[variantKey(s, c)] ?? 0
  return total
}

/** Plain sizes (42, XL) read "Choose your size"; units (5KG, 2L) read "Choose an option". */
export function optionLabel(sizes: string[]): 'size' | 'option' {
  return sizes.every((s) => /^(\d+(\.\d+)?|UK \d+(\.\d+)?|X{0,3}[SL]|M|[45]XL)$/.test(s)) ? 'size' : 'option'
}

export function needsOptions(p: OptionStock): { size: boolean; color: boolean } {
  return { size: (p.sizes?.length ?? 0) > 0, color: (p.colors?.length ?? 0) > 0 }
}

/** True when sizes or units are priced differently, so a card reads "From ₦x". */
export function hasPriceRange(p: {
  size_prices?: Record<string, { price_kobo: number }>
}): boolean {
  return new Set(Object.values(p.size_prices ?? {}).map((o) => o.price_kobo)).size > 1
}

/** Why the customer can't add yet, or null when every needed choice is made. */
export function missingChoice(p: OptionStock, size: string | null, color: string | null): string | null {
  const need = needsOptions(p)
  if (need.size && !size) return `Choose your ${optionLabel(p.sizes ?? [])} first`
  if (need.color && !color) return 'Choose a colour first'
  return null
}

const chip = 'min-w-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors'
const chipOn = 'border-primary bg-primary text-primary-foreground'
const chipOff = 'border-border bg-background text-foreground hover:border-primary/60'

function Chips({
  name,
  options,
  value,
  onChange,
  soldOut,
  alert,
}: {
  name: string
  options: string[]
  value: string | null
  onChange: (v: string) => void
  soldOut: (v: string) => boolean
  alert: boolean
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const out = soldOut(o)
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={value === o}
            aria-label={out ? `${name} ${o}, sold out` : `${name} ${o}`}
            disabled={out}
            onClick={() => onChange(o)}
            className={cn(
              chip,
              value === o ? chipOn : chipOff,
              alert && !value && 'border-destructive',
              out && 'cursor-not-allowed line-through opacity-40',
            )}
          >
            {o}
          </button>
        )
      })}
    </div>
  )
}

/** The customer picks a size or unit and a colour, whichever the product offers. */
export function OptionChoice({
  product,
  size,
  color,
  onSize,
  onColor,
  highlight = false,
}: {
  product: OptionStock
  size: string | null
  color: string | null
  onSize: (size: string) => void
  onColor: (color: string) => void
  highlight?: boolean
}) {
  const sizes = product.sizes ?? []
  const colors = product.colors ?? []
  const kind = optionLabel(sizes)
  const left = unitsLeft(product, size, color)
  const ready = (!sizes.length || size) && (!colors.length || color)
  return (
    <div className="space-y-4">
      {sizes.length > 0 && (
        <div className="space-y-2">
          <p className={cn('text-sm font-medium', highlight && !size ? 'text-destructive' : 'text-foreground')}>
            {size ? `${kind === 'size' ? 'Size' : 'Option'}: ${size}` : `Choose your ${kind}`}
          </p>
          <Chips
            name={kind === 'size' ? 'Size' : 'Option'}
            options={sizes}
            value={size}
            onChange={onSize}
            soldOut={(s) => unitsLeft(product, s, color) === 0}
            alert={highlight}
          />
        </div>
      )}
      {colors.length > 0 && (
        <div className="space-y-2">
          <p className={cn('text-sm font-medium', highlight && !color ? 'text-destructive' : 'text-foreground')}>
            {color ? `Colour: ${color}` : 'Choose a colour'}
          </p>
          <Chips
            name="Colour"
            options={colors}
            value={color}
            onChange={onColor}
            soldOut={(c) => unitsLeft(product, size, c) === 0}
            alert={highlight}
          />
        </div>
      )}
      {ready && left !== undefined && <p className="text-sm text-muted-foreground">{left} left</p>}
    </div>
  )
}
