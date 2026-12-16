'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Skeleton } from '@avdan/ui'
import { EmptyState, InlineError, Notice, PageHeader, useVendorAccount } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { FilterPills } from '@/modules/catalog/components/filter-pills'
import { useCatalog } from '@/modules/catalog/hooks/use-catalog'
import { FILTERS, SORTS, arrange, inventoryCounts, stockState, type InventoryFilter, type InventorySort } from '../lib/inventory'
import { useIsDesktop } from '../hooks/use-desktop'
import { BulkCatalogue } from './bulk-catalogue'
import { InventoryRow, ROW_COLS } from './inventory-row'

export function InventoryPage({ bulk = false, initialFilter = 'all' }: { bulk?: boolean; initialFilter?: InventoryFilter }) {
  const router = useRouter()
  const desktop = useIsDesktop()
  const account = useVendorAccount()
  const { data, isLoading, error, refetch, isFetching } = useCatalog()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<InventoryFilter>(initialFilter)
  const [sort, setSort] = useState<InventorySort>('name')

  const all = useMemo(() => data?.products ?? [], [data])
  const shown = arrange(all, search, filter, sort)
  const counts = inventoryCounts(all)
  const out = all.filter((p) => stockState(p) === 'out').length
  const low = all.filter((p) => stockState(p) === 'low').length

  if (bulk) {
    return desktop ? (
      <BulkCatalogue onExit={() => router.push(ROUTES.inventory)} />
    ) : (
      <EmptyState
        art="lock"
        title="Edit on a larger screen"
        message="The bulk editor needs a desktop. You can still update each product's stock and price here."
        action={{ label: 'Back to inventory', onClick: () => router.push(ROUTES.inventory) }}
      />
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description={isLoading ? 'Loading…' : all.length === 0 ? '0 products' : `${shown.length} of ${all.length} products`}
        actions={
          <Button asChild variant="outline" className="hidden min-h-11 lg:inline-flex">
            <Link href={`${ROUTES.inventory}?bulk=1`}>Bulk edit</Link>
          </Button>
        }
      />

      {account.isReadOnly && <Notice tone="gold">Your store is suspended. You can see your stock but not change it.</Notice>}

      {!isLoading && !error && (out > 0 || low > 0) && (
        <Notice
          tone="gold"
          action={out > 0 ? <Button variant="ghost" className="min-h-11" onClick={() => setFilter('out')}>Review</Button> : undefined}
        >
          {out} out of stock (hidden from customers until restocked). {low} running low (1 to 5 left).
        </Notice>
      )}

      {isLoading && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading stock">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      )}
      {!isLoading && error && <InlineError message="Could not load your inventory." onRetry={() => void refetch()} retrying={isFetching} />}

      {!isLoading && !error && all.length === 0 && (
        <EmptyState art="store" title="Add your first product" message="Products you add will appear here for stock and pricing updates." action={{ label: 'Add product', onClick: () => router.push(`${ROUTES.products}?editor=new`) }} />
      )}

      {!isLoading && !error && all.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" aria-label="Search by product name" className="h-11 pl-9" />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as InventorySort)}>
              <SelectTrigger className="h-11 w-full sm:w-52" aria-label="Sort by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>Sort: {s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <FilterPills label="Filter by stock" filters={FILTERS} value={filter} counts={counts} onChange={setFilter} />

          {shown.length === 0 ? (
            <EmptyState
              art="empty"
              title="No matching products"
              message="Try a shorter search or change the status."
              action={{ label: 'Clear filters', onClick: () => { setSearch(''); setFilter('all') } }}
            />
          ) : (
            <section className="overflow-hidden rounded-2xl border border-border bg-card" aria-label="Stock list">
              <div className={`${ROW_COLS} hidden border-b border-border bg-secondary/50 px-4 py-2 text-sm font-bold md:grid`}>
                <span>Product</span>
                <span>Price</span>
                <span>Stock</span>
                <span>Status</span>
                <span className="w-28">Availability</span>
              </div>
              <ul>
                {shown.map((p) => (
                  <InventoryRow key={p.id} product={p} readOnly={account.isReadOnly} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
