'use client'

import { useState } from 'react'
import { Package, Search } from 'lucide-react'
import { EmptyState, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Skeleton } from '@avdan/ui'
import { useCatalog } from '@/modules/catalog/hooks/use-catalog'
import { FILTERS, SORTS, arrange, stockState, type InventoryFilter, type InventorySort } from '../lib/inventory'
import { InventoryRow } from './inventory-row'

export function InventoryPage() {
  const { data, isLoading, error, refetch } = useCatalog()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<InventoryFilter>('all')
  const [sort, setSort] = useState<InventorySort>('name')

  const all = data?.products ?? []
  const shown = arrange(all, search, filter, sort)
  const out = all.filter((p) => stockState(p) === 'out').length
  const low = all.filter((p) => stockState(p) === 'low').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Inventory</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isLoading ? 'Loading…' : `${shown.length} of ${all.length} products`}
        </p>
        {(out > 0 || low > 0) && (
          <p className="mt-2 text-sm font-medium text-destructive">
            {out > 0 && `${out} out of stock (hidden from customers until restocked). `}
            {low > 0 && `${low} running low.`}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name"
            aria-label="Search by product name"
            className="pl-9"
          />
        </div>
        <Select value={filter} onValueChange={(v) => setFilter(v as InventoryFilter)}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as InventorySort)}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Sort by">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                Sort: {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      )}

      {!isLoading && error && (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Failed to load your inventory"
          description="Please try again."
          action={{ label: 'Retry', onClick: () => refetch() }}
        />
      )}

      {!isLoading && !error && shown.length === 0 && (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={all.length === 0 ? 'No products yet' : 'No matching products'}
          description={
            all.length === 0 ? 'Add products on the Products page and they appear here.' : 'Try another word or filter.'
          }
        />
      )}

      <div className="space-y-3">
        {shown.map((p) => (
          <InventoryRow key={p.id} product={p} />
        ))}
      </div>
    </div>
  )
}
