'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Crosshair, SlidersHorizontal } from 'lucide-react'
import { lgasForState, NIGERIA_STATES } from '@avdan/types'
import {
  Button,
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  toast,
} from '@avdan/ui'

import { FilterPill } from '@/components/common/filter-pill'
import { RemovableChip } from '@/components/common/chip'
import type { Category } from '@/modules/categories/types'
import { categoryOptions } from '@/modules/categories/lib/nest'
import { requestNearMe } from '@/modules/location/components/location-filter'

export interface FilterState {
  sort: string
  categoryId?: string
  vendorId?: string
  /** Title of the curated list being viewed (Today's deals, Best sellers, ...), shown as a removable chip. */
  list?: string
  minPrice: string
  maxPrice: string
  availableOnly: boolean
}

export interface Location {
  state?: string
  lga?: string
  near?: string
  onChange: (patch: { state?: string; lga?: string; near?: string }) => void
}

interface ProductFiltersProps {
  filters: FilterState
  categories?: Category[]
  showCategoryFilter?: boolean
  totalResults?: number
  /** Noun for the count, e.g. "product". */
  noun?: string
  /** Stores to choose from. */
  stores?: { id: string; name: string }[]
  /** Where the shopper is looking: State, LGA and "Near me". */
  location?: Location
  onFilterChange: (patch: Partial<FilterState>) => void
  onReset: () => void
}

const SORT_OPTIONS = [
  { value: 'popular', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price low to high' },
  { value: 'price_desc', label: 'Price high to low' },
] as const

const PRICE_RANGES = [
  { label: 'Under ₦5,000', min: '', max: '5000' },
  { label: '₦5,000 – ₦20,000', min: '5000', max: '20000' },
  { label: '₦20,000 – ₦100,000', min: '20000', max: '100000' },
  { label: 'Over ₦100,000', min: '100000', max: '' },
]

const naira = (v: string) => `₦${Number(v).toLocaleString('en-NG')}`
const input =
  'h-11 w-full rounded-xl border border-border bg-background px-3 text-[0.95rem] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const nativeSelect = `${input} appearance-none disabled:opacity-50`

function priceLabel(min: string, max: string): string | undefined {
  if (min && max) return `${naira(min)} – ${naira(max)}`
  if (min) return `From ${naira(min)}`
  if (max) return `Up to ${naira(max)}`
  return undefined
}

/** One option in a pick-one list. */
function Option({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex min-h-10 w-full items-center rounded-lg px-3 text-left text-[0.92rem] transition-colors',
        active ? 'bg-accent font-bold text-info' : 'hover:bg-secondary',
      )}
    >
      {children}
    </button>
  )
}

function PickList({
  items,
  value,
  allLabel,
  onPick,
  searchable,
}: {
  items: { id: string; label: string }[]
  value?: string
  allLabel: string
  onPick: (id?: string) => void
  searchable?: boolean
}) {
  const [q, setQ] = useState('')
  const shown = useMemo(() => items.filter((i) => i.label.toLowerCase().includes(q.trim().toLowerCase())), [items, q])
  return (
    <div>
      {searchable && (
        <input className={`${input} mb-2`} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the list" />
      )}
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {!q && (
          <Option active={!value} onClick={() => onPick(undefined)}>
            {allLabel}
          </Option>
        )}
        {shown.map((i) => {
          const sub = i.label.includes(' › ')
          return (
            <Option key={i.id} active={value === i.id} onClick={() => onPick(i.id)}>
              <span className={sub ? 'pl-4 text-muted-foreground' : 'font-semibold'}>{sub ? i.label.split(' › ').slice(1).join(' › ') : i.label}</span>
            </Option>
          )
        })}
        {shown.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Nothing matches.</p>}
      </div>
    </div>
  )
}

function PriceFields({
  min,
  max,
  onApply,
}: {
  min: string
  max: string
  onApply: (min: string, max: string) => void
}) {
  const [lo, setLo] = useState(min)
  const [hi, setHi] = useState(max)
  useEffect(() => setLo(min), [min])
  useEffect(() => setHi(max), [max])
  const commit = () => {
    if (lo !== min || hi !== max) onApply(lo, hi)
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="grid gap-1.5 text-[0.85rem] font-bold">
          Min (₦)
          <input
            className={input}
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="0"
            value={lo}
            onChange={(e) => setLo(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
        </label>
        <label className="grid gap-1.5 text-[0.85rem] font-bold">
          Max (₦)
          <input
            className={input}
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="Any"
            value={hi}
            onChange={(e) => setHi(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRICE_RANGES.map((r) => {
          const on = r.min === min && r.max === max
          return (
            <button
              key={r.label}
              type="button"
              aria-pressed={on}
              onClick={() => onApply(on ? '' : r.min, on ? '' : r.max)}
              className={cn(
                'min-h-9 rounded-full border px-3 text-[0.82rem] font-bold transition-colors',
                on ? 'border-info bg-accent text-info' : 'border-border hover:border-info hover:text-info',
              )}
            >
              {r.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function LocationFields({ location }: { location: Location }) {
  const [locating, setLocating] = useState(false)
  const lgas = location.state ? lgasForState(location.state) : []
  async function toggleNear() {
    if (location.near) return location.onChange({ near: undefined })
    setLocating(true)
    try {
      location.onChange({ near: await requestNearMe() })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not get your location.')
    } finally {
      setLocating(false)
    }
  }
  return (
    <div className="space-y-3">
      <label className="grid gap-1.5 text-[0.85rem] font-bold">
        State
        <select
          className={nativeSelect}
          value={location.state ?? ''}
          onChange={(e) => location.onChange({ state: e.target.value || undefined, lga: undefined })}
        >
          <option value="">All states</option>
          {NIGERIA_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-[0.85rem] font-bold">
        Local government
        <select
          className={nativeSelect}
          value={location.lga ?? ''}
          disabled={!location.state}
          onChange={(e) => location.onChange({ lga: e.target.value || undefined })}
        >
          <option value="">{location.state ? 'All LGAs' : 'Pick a state first'}</option>
          {lgas.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={toggleNear}
        disabled={locating}
        aria-pressed={Boolean(location.near)}
        className={cn(
          'flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border text-[0.9rem] font-bold transition-colors',
          location.near ? 'border-info bg-accent text-info' : 'border-border hover:border-info hover:text-info',
        )}
      >
        <Crosshair className="h-4 w-4" aria-hidden />
        {locating ? 'Locating…' : location.near ? 'Nearest first (on)' : 'Show nearest first'}
      </button>
    </div>
  )
}

function SheetRow({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center justify-between gap-3 py-1 text-left">
      <span className="font-bold">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <span className="truncate">{value}</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
      </span>
    </button>
  )
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn(
        'inline-flex h-11 items-center gap-2.5 rounded-full border px-4 text-[0.9rem] font-bold transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        on ? 'border-info bg-accent text-info' : 'border-border bg-background hover:border-info hover:text-info',
      )}
    >
      <span className={cn('relative h-5 w-9 rounded-full transition-colors', on ? 'bg-primary' : 'bg-border')} aria-hidden>
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', on ? 'left-[18px]' : 'left-0.5')} />
      </span>
      {children}
    </button>
  )
}

export function ProductFilters({
  filters,
  categories,
  showCategoryFilter = false,
  totalResults,
  noun = 'product',
  stores,
  location,
  onFilterChange,
  onReset,
}: ProductFiltersProps) {
  // Categories arrive from a client-only fetch; gating on mount keeps the first client render
  // identical to the server's, which avoids a hydration mismatch.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const cats = mounted ? categories : undefined
  const [sheet, setSheet] = useState(false)
  const [view, setView] = useState<null | 'category' | 'store' | 'price' | 'location'>(null)

  const catItems = useMemo(
    () => categoryOptions(cats ?? []).map(({ cat, label }) => ({ id: cat.id, label })),
    [cats],
  )
  const storeItems = useMemo(() => (stores ?? []).map((s) => ({ id: s.id, label: s.name })), [stores])
  const catName = catItems.find((c) => c.id === filters.categoryId)?.label
  const storeName = storeItems.find((s) => s.id === filters.vendorId)?.label
  const price = priceLabel(filters.minPrice, filters.maxPrice)
  const where = location ? [location.state, location.lga].filter(Boolean).join(' · ') || (location.near ? 'Nearest first' : undefined) : undefined

  const activeCount = [filters.list, catName, storeName, price, where, filters.availableOnly].filter(Boolean).length

  const categorySection =
    showCategoryFilter && catItems.length > 0 ? (
      <PickList items={catItems} value={filters.categoryId} allLabel="All categories" onPick={(id) => onFilterChange({ categoryId: id })} />
    ) : null
  const storeSection =
    storeItems.length > 0 ? (
      <PickList items={storeItems} value={filters.vendorId} allLabel="All stores" searchable={storeItems.length > 8} onPick={(id) => onFilterChange({ vendorId: id })} />
    ) : null
  const priceSection = <PriceFields min={filters.minPrice} max={filters.maxPrice} onApply={(a, b) => onFilterChange({ minPrice: a, maxPrice: b })} />

  return (
    <div className="mb-6">
      {/* Desktop: pills that open small panels. */}
      <div className="hidden flex-wrap items-center gap-2.5 lg:flex" role="group" aria-label="Filter products">
        {categorySection && (
          <FilterPill label="Category" value={catName} panelClassName="w-80">
            {categorySection}
          </FilterPill>
        )}
        {storeSection && (
          <FilterPill label="Store" value={storeName} panelClassName="w-80">
            {storeSection}
          </FilterPill>
        )}
        <FilterPill label="Price" value={price} panelClassName="w-[22rem]">
          {priceSection}
        </FilterPill>
        {location && (
          <FilterPill label="Location" value={where} panelClassName="w-80">
            <LocationFields location={location} />
          </FilterPill>
        )}
        <Toggle on={filters.availableOnly} onChange={(v) => onFilterChange({ availableOnly: v })}>
          In stock only
        </Toggle>
        {activeCount > 0 && (
          <button type="button" onClick={onReset} className="min-h-11 px-2 text-[0.9375rem] font-bold text-info hover:underline hover:underline-offset-4">
            Clear all
          </button>
        )}
      </div>

      {/* Count and sort (all sizes), with the Filters button below lg. */}
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2.5 lg:mt-5">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3.5 text-[0.88rem] font-bold hover:border-info hover:text-info lg:hidden"
          onClick={() => setSheet(true)}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
          Filters
          {activeCount > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.7rem] text-primary-foreground">{activeCount}</span>
          )}
        </button>
        <b className="text-[0.95rem]" aria-live="polite">
          {totalResults === undefined ? '' : `${totalResults.toLocaleString()} ${noun}${totalResults === 1 ? '' : 's'}`}
        </b>
        <label className="ml-auto flex items-center gap-3 whitespace-nowrap text-[0.92rem] font-bold">
          <span className="max-sm:sr-only">Sort by</span>
          <Select value={filters.sort} onValueChange={(v) => onFilterChange({ sort: v })}>
            <SelectTrigger className="h-11 min-w-[10.5rem] rounded-xl bg-background font-normal max-sm:min-w-0">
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

      {/* The list being viewed (Today's deals, ...) stays removable. */}
      {filters.list && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <RemovableChip label={filters.list} onRemove={() => onFilterChange({ list: undefined })} />
        </div>
      )}

      {/* Below lg: a bottom sheet. Each filter is one row showing its value; tapping it opens just that
          list (with search), so the sheet stays short however many categories or stores there are. */}
      <Sheet
        open={sheet}
        onOpenChange={(o) => {
          setSheet(o)
          if (!o) setView(null)
        }}
      >
        <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto rounded-t-3xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5">
          {view === null ? (
            <>
              <SheetHeader className="mb-2 flex-row items-center justify-between space-y-0">
                <SheetTitle>Filters</SheetTitle>
                {activeCount > 0 && (
                  <button type="button" onClick={onReset} className="min-h-11 text-[0.9375rem] font-bold text-info">
                    Clear all
                  </button>
                )}
              </SheetHeader>
              <div className="divide-y divide-border">
                {categorySection && <SheetRow label="Category" value={catName ?? 'All'} onClick={() => setView('category')} />}
                {storeSection && <SheetRow label="Store" value={storeName ?? 'All'} onClick={() => setView('store')} />}
                <SheetRow label="Price" value={price ?? 'Any'} onClick={() => setView('price')} />
                {location && <SheetRow label="Location" value={where ?? 'Anywhere'} onClick={() => setView('location')} />}
                <div className="flex min-h-14 items-center justify-between py-1">
                  <span className="font-bold">In stock only</span>
                  <Toggle on={filters.availableOnly} onChange={(v) => onFilterChange({ availableOnly: v })}>
                    {filters.availableOnly ? 'On' : 'Off'}
                  </Toggle>
                </div>
              </div>
              <Button className="mt-5 h-12 w-full rounded-xl font-bold" onClick={() => setSheet(false)}>
                {totalResults === undefined ? 'Done' : `Show ${totalResults.toLocaleString()} ${noun}${totalResults === 1 ? '' : 's'}`}
              </Button>
            </>
          ) : (
            <>
              <SheetHeader className="mb-4 flex-row items-center gap-1 space-y-0">
                <button type="button" onClick={() => setView(null)} aria-label="Back to filters" className="-ml-2 grid h-11 w-11 place-items-center rounded-full hover:bg-secondary">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <SheetTitle className="capitalize">{view}</SheetTitle>
              </SheetHeader>
              {view === 'category' && (
                <PickList
                  items={catItems}
                  value={filters.categoryId}
                  allLabel="All categories"
                  searchable
                  onPick={(id) => {
                    onFilterChange({ categoryId: id })
                    setView(null)
                  }}
                />
              )}
              {view === 'store' && (
                <PickList
                  items={storeItems}
                  value={filters.vendorId}
                  allLabel="All stores"
                  searchable
                  onPick={(id) => {
                    onFilterChange({ vendorId: id })
                    setView(null)
                  }}
                />
              )}
              {view === 'price' && priceSection}
              {view === 'location' && location && <LocationFields location={location} />}
              <Button variant="outline" className="mt-5 h-12 w-full rounded-xl font-bold" onClick={() => setView(null)}>
                Back to filters
              </Button>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
