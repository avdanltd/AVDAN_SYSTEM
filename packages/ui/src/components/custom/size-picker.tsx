'use client'

import { useState } from 'react'

import { cn } from '../../lib/utils'

/** Common (EU) shoe sizes offered as ready-made boxes; vendors can add any other. */
const SHOE_SIZES = Array.from({ length: 14 }, (_, i) => String(35 + i))
const SIZE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ./-]{0,7}$/

const chip =
  'min-w-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors'
const chipOn = 'border-primary bg-primary text-primary-foreground'
const chipOff = 'border-border bg-background text-foreground hover:border-primary/60'

/** The vendor ticks every size in stock, and can add sizes that aren't listed. */
export function SizeChecklist({
  value,
  onChange,
}: {
  value: string[]
  onChange: (sizes: string[]) => void
}) {
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')
  const options = [...SHOE_SIZES, ...value.filter((s) => !SHOE_SIZES.includes(s))]

  const toggle = (size: string) =>
    onChange(value.includes(size) ? value.filter((s) => s !== size) : [...value, size])

  function addCustom() {
    const size = custom.trim().replace(/\s+/g, ' ').toUpperCase()
    if (!size) return
    if (!SIZE_PATTERN.test(size)) {
      setError('Use something short, like 49 or UK 9.')
      return
    }
    if (!value.includes(size)) onChange([...value, size])
    setCustom('')
    setError('')
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-semibold text-foreground">Available shoe sizes</p>
        <p className="text-xs text-muted-foreground">
          Tick every size you have. Customers pick one of these. Tap a ticked size to remove it.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((size) => (
          <button
            key={size}
            type="button"
            role="checkbox"
            aria-checked={value.includes(size)}
            onClick={() => toggle(size)}
            className={cn(chip, value.includes(size) ? chipOn : chipOff)}
          >
            {value.includes(size) ? `✓ ${size}` : size}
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
          placeholder="Other size, e.g. 49 or UK 9"
          aria-label="Add another size"
          className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
        />
        <button type="button" onClick={addCustom} className={cn(chip, chipOff, 'py-1.5')}>
          Add size
        </button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

/** The customer picks one of the sizes on offer. */
export function SizeChoice({
  sizes,
  value,
  onChange,
  highlight = false,
}: {
  sizes: string[]
  value: string | null
  onChange: (size: string) => void
  /** Draw attention after the customer tried to add without choosing. */
  highlight?: boolean
}) {
  return (
    <div className="space-y-2">
      <p className={cn('text-sm font-medium', highlight && !value ? 'text-destructive' : 'text-foreground')}>
        {value ? `Size: ${value}` : 'Choose your size'}
      </p>
      <div role="radiogroup" aria-label="Size" className="flex flex-wrap gap-2">
        {sizes.map((size) => (
          <button
            key={size}
            type="button"
            role="radio"
            aria-checked={value === size}
            onClick={() => onChange(size)}
            className={cn(chip, value === size ? chipOn : chipOff, highlight && !value && 'border-destructive')}
          >
            {size}
          </button>
        ))}
      </div>
    </div>
  )
}
