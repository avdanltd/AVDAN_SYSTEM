'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LayoutGrid, List, Plus, Search } from 'lucide-react'
import { Button, ConfirmDialog, Input, Skeleton, cn } from '@avdan/ui'
import { EmptyState, InlineError, Notice, PageHeader, useVendorAccount } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { useCatalog } from '../hooks/use-catalog'
import { useToggleAvailability } from '../hooks/use-toggle-availability'
import { useDeleteProduct } from '../hooks/use-delete-product'
import { FILTERS, isStatusFilter, matchesFilter, sortProducts, statusCounts, type CatalogSort, type StatusFilter } from '../lib/product-status'
import type { Product } from '../types'
import { FilterPills } from './filter-pills'
import { ProductCard, ProductTable, type ProductActions } from './product-card'
import { ProductEditor } from './product-editor'

/**
 * Products. The editor is routable view state inside this page (`?editor=new` or `?editor=<id>`),
 * so the browser's back button leaves it and the list's search, filter, sort and view survive
 * the round trip (this component stays mounted).
 */
export function CatalogPage({ show, editor }: { show?: string; editor?: string }) {
  const router = useRouter()
  const account = useVendorAccount()
  const { data, isLoading, error, refetch, isFetching } = useCatalog()
  const all = useMemo(() => data?.products ?? [], [data])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StatusFilter>(isStatusFilter(show) ? show : 'all')
  const [view, setView] = useState<'grid' | 'table'>('grid')
  const [sort, setSort] = useState<CatalogSort>('name')
  const [descending, setDescending] = useState(false)
  const [toDelete, setToDelete] = useState<Product | null>(null)
  const [failedAvailability, setFailedAvailability] = useState<string | null>(null)

  const toggle = useToggleAvailability()
  const remove = useDeleteProduct()

  const counts = statusCounts(all)
  const needle = query.trim().toLowerCase()
  const products = sortProducts(
    all.filter((p) => matchesFilter(p, filter) && (!needle || `${p.name} ${p.description ?? ''} ${p.category_name ?? ''}`.toLowerCase().includes(needle))),
    sort,
    descending,
  )
  const narrowed = needle !== '' || filter !== 'all'
  const readOnly = account.isReadOnly

  if (editor) {
    return <ProductEditor editorId={editor} products={all} loading={isLoading} loadError={Boolean(error)} onRetry={() => void refetch()} onClose={() => router.push(ROUTES.products)} />
  }

  const actions: ProductActions = {
    readOnly,
    pendingAvailability: toggle.isPending ? (toggle.variables?.id ?? null) : null,
    failedAvailability,
    onToggle: (p, available) => {
      setFailedAvailability(null)
      toggle.mutate({ id: p.id, available }, { onError: () => setFailedAvailability(p.id) })
    },
    onEdit: (p) => router.push(`${ROUTES.products}?editor=${encodeURIComponent(p.id)}`),
    onDelete: setToDelete,
  }
  const clear = () => {
    setQuery('')
    setFilter('all')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={isLoading ? 'Loading…' : all.length === 0 ? '0 products' : `${products.length} of ${all.length} products`}
        actions={
          <>
            <Button asChild variant="outline" className="hidden min-h-11 lg:inline-flex">
              <Link href={`${ROUTES.inventory}?bulk=1`}>Bulk edit</Link>
            </Button>
            <Button className="min-h-11" disabled={readOnly} onClick={() => router.push(`${ROUTES.products}?editor=new`)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden />
              Add product
            </Button>
          </>
        }
      />

      {readOnly && <Notice tone="gold">Your store is suspended. You can see your products but not change them. Contact support from Messages.</Notice>}

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Loading products">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      )}

      {!isLoading && error && <InlineError message="Could not load your products." onRetry={() => void refetch()} retrying={isFetching} />}

      {!isLoading && !error && all.length === 0 && (
        <EmptyState
          art="store"
          title="Add your first product"
          message="Products you add are reviewed by AVDAN, then appear for customers."
          action={{ label: 'Add product', onClick: () => router.push(`${ROUTES.products}?editor=new`) }}
        />
      )}

      {!isLoading && !error && all.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="h-11 pl-9"
              />
            </div>
            <div className="flex gap-1" role="group" aria-label="View">
              {(
                [
                  ['grid', LayoutGrid, 'Grid view'],
                  ['table', List, 'Table view'],
                ] as const
              ).map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={view === key}
                  aria-label={label}
                  onClick={() => setView(key)}
                  className={cn('grid h-11 w-11 place-items-center rounded-full border', view === key ? 'border-primary bg-primary/10 text-primary' : 'border-border')}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
          <FilterPills label="Filter by status" filters={FILTERS} value={filter} counts={counts} onChange={setFilter} />

          {products.length === 0 ? (
            <EmptyState
              art="empty"
              title="No matching products"
              message={needle ? `Nothing matches "${query.trim()}"${filter !== 'all' ? ' in this status' : ''}. Try a shorter search or change the status.` : 'No products have this status.'}
              action={narrowed ? { label: 'Clear filters', onClick: clear } : undefined}
            />
          ) : view === 'table' ? (
            <ProductTable
              products={products}
              actions={actions}
              sort={sort}
              descending={descending}
              onSort={(key) => {
                if (key === sort) setDescending((d) => !d)
                else {
                  setSort(key)
                  setDescending(false)
                }
              }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} actions={actions} />
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this product?"
        description={`"${toDelete?.name ?? ''}" will be removed from your catalogue for good. Past orders are not affected.`}
        confirmLabel="Delete product"
        destructive
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
    </div>
  )
}
