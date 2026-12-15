'use client'

import { useEffect, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@avdan/ui'

import { RemovableChip } from '@/components/common/chip'
import type { Category } from '@/modules/categories/types'
import { categoryOptions } from '@/modules/categories/lib/nest'

export interface FilterState {
  sort: string
  categoryId?: string
  minPrice: string
  maxPrice: string
  availableOnly: boolean
}

interface ProductFiltersProps {
  filters: FilterState
  categories?: Category[]
  showCategoryFilter?: boolean
  totalResults?: number
  /** Noun for the count, e.g. "product". */
  noun?: string
  /** Location controls (state, LGA, near me), shown inside the panel. */
  location?: React.ReactNode
  onFilterChange: (patch: Partial<FilterState>) => void
  onReset: () => void
}

const SORT_OPTIONS = [
  { value: 'popular', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price low to high' },
  { value: 'price_desc', label: 'Price high to low' },
] as const

const field = 'grid min-w-0 gap-[7px] text-[0.92rem] font-bold'
const input =
  'h-11 w-full rounded-xl border border-border bg-background px-3 text-[0.95rem] font-normal text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function money(v: string) {
  return `₦${Number(v).toLocaleString('en-NG')}`
}

export function ProductFilters({
  filters,
  categories,
  showCategoryFilter = false,
  totalResults,
  noun = 'product',
  location,
  onFilterChange,
  onReset,
}: ProductFiltersProps) {
  // Categories arrive from a client-only fetch; gating on mount keeps the first client render
  // identical to the server's, which avoids a hydration mismatch.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const cats = mounted ? categories : undefined

  const [open, setOpen] = useState(false)
  const [min, setMin] = useState(filters.minPrice)
  const [max, setMax] = useState(filters.maxPrice)
  useEffect(() => setMin(filters.minPrice), [filters.minPrice])
  useEffect(() => setMax(filters.maxPrice), [filters.maxPrice])

  const selectedCategory = showCategoryFilter ? cats?.find((c) => c.id === filters.categoryId) : undefined
  const chosen: { key: string; label: string; remove: () => void }[] = []
  if (selectedCategory) chosen.push({ key: 'cat', label: selectedCategory.name, remove: () => onFilterChange({ categoryId: undefined }) })
  if (filters.minPrice) chosen.push({ key: 'min', label: `From ${money(filters.minPrice)}`, remove: () => onFilterChange({ minPrice: '' }) })
  if (filters.maxPrice) chosen.push({ key: 'max', label: `Up to ${money(filters.maxPrice)}`, remove: () => onFilterChange({ maxPrice: '' }) })
  if (filters.availableOnly) chosen.push({ key: 'stock', label: 'In stock only', remove: () => onFilterChange({ availableOnly: false }) })

  function apply(e: React.FormEvent) {
    e.preventDefault()
    onFilterChange({ minPrice: min, maxPrice: max })
    setOpen(false)
  }

  return (
    <div>
      {/* Filter panel: always visible on large screens, opened by the Filters button below that. */}
      <form
        onSubmit={apply}
        className={`my-6 rounded-2xl bg-secondary p-5 lg:block ${open ? 'block' : 'hidden'}`}
        aria-label="Filter products"
      >
        <div className="grid grid-cols-2 items-end gap-3.5 lg:grid-cols-[1.4fr_.8fr_.8fr_auto_auto_auto]">
          {showCategoryFilter && cats && cats.length > 0 && (
            <label className={`${field} col-span-2 lg:col-span-1`}>
              Category
              <Select
                value={filters.categoryId ?? 'all'}
                onValueChange={(v) => onFilterChange({ categoryId: v === 'all' ? undefined : v })}
              >
                <SelectTrigger className="h-11 rounded-xl bg-background font-normal">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {categoryOptions(cats).map(({ cat, label }) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          )}
          <label className={field}>
            Min price (₦)
            <input className={input} type="number" min={0} inputMode="numeric" placeholder="0" value={min} onChange={(e) => setMin(e.target.value)} />
          </label>
          <label className={field}>
            Max price (₦)
            <input className={input} type="number" min={0} inputMode="numeric" placeholder="Any" value={max} onChange={(e) => setMax(e.target.value)} />
          </label>
          <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.92rem] font-bold lg:col-span-1">
            <input
              type="checkbox"
              className="h-[18px] w-[18px] accent-[hsl(var(--primary))]"
              checked={filters.availableOnly}
              onChange={(e) => onFilterChange({ availableOnly: e.target.checked })}
            />
            In stock only
          </label>
          <button type="button" onClick={onReset} className="min-h-11 justify-self-start text-[0.9375rem] font-bold text-info hover:underline hover:underline-offset-4">
            Reset
          </button>
          <Button type="submit" className="h-11 rounded-xl px-6 font-bold">
            Apply filters
          </Button>
        </div>
        {location && <div className="mt-4 border-t border-border pt-4">{location}</div>}
      </form>

      {/* Toolbar: Filters button (below lg), count, sort. */}
      <div className="mb-5 flex flex-wrap items-center gap-x-2.5 gap-y-2.5 max-lg:mt-5">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3.5 text-[0.88rem] font-bold hover:border-info hover:text-info lg:hidden"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
          Filters
          {chosen.length > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.7rem] text-primary-foreground">
              {chosen.length}
            </span>
          )}
        </button>
        <b className="text-[0.95rem]" aria-live="polite">
          {totalResults === undefined ? '' : `${totalResults.toLocaleString()} ${noun}${totalResults === 1 ? '' : 's'}`}
        </b>
        <label className="ml-auto flex items-center gap-3 whitespace-nowrap text-[0.92rem] font-bold">
          <span className="max-sm:sr-only">Sort by</span>
          <Select value={filters.sort} onValueChange={(v) => onFilterChange({ sort: v })}>
            <SelectTrigger className="h-11 min-w-[9.5rem] rounded-xl bg-background font-normal max-sm:min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>

      {chosen.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {chosen.map((c) => (
            <RemovableChip key={c.key} label={c.label} onRemove={c.remove} />
          ))}
          <button type="button" onClick={onReset} className="min-h-11 px-2 text-[0.9375rem] font-bold text-info hover:underline hover:underline-offset-4">
            Clear all
          </button>
        </div>
      )}
    </div>
  )
}

