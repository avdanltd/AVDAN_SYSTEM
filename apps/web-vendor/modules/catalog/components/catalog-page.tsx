'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Package, Plus, Pencil, Search, Trash2 } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Badge,
  Switch,
  Skeleton,
  EmptyState,
  ConfirmDialog,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@avdan/ui'
import { useCatalog } from '../hooks/use-catalog'
import { useToggleAvailability } from '../hooks/use-toggle-availability'
import { useDeleteProduct } from '../hooks/use-delete-product'
import { ProductForm } from './product-form'
import type { Product } from '../types'
import { formatPrice } from '@/lib/format'
import { statusCounts, statusOf, type StatusFilter } from '../lib/product-status'

const FILTERS: { value: StatusFilter; label: string; alert?: boolean }[] = [
  { value: 'all', label: 'All products' },
  { value: 'available', label: 'Available' },
  { value: 'awaiting', label: 'Awaiting approval', alert: true },
  { value: 'rejected', label: 'Rejected', alert: true },
  { value: 'out_of_stock', label: 'Out of stock', alert: true },
]

function ProductCard({ product }: { product: Product }) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const { mutate: toggleAvailability, isPending: toggling } = useToggleAvailability()
  const { mutate: deleteProduct, isPending: deleting } = useDeleteProduct()

  return (
    <>
      <Card className="flex flex-col shadow-card">
        <CardContent className="flex-1 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-foreground">{product.name}</p>
              {product.description && (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {product.description}
                </p>
              )}
            </div>
            {product.approval_status === 'PENDING' ? (
              <Badge variant="outline">Awaiting approval</Badge>
            ) : product.approval_status === 'REJECTED' ? (
              <Badge variant="destructive">Rejected</Badge>
            ) : (
              <Badge
                variant={product.available ? 'default' : 'secondary'}
                className={product.available ? 'bg-success-muted text-success hover:bg-success-muted' : ''}
              >
                {product.available ? 'Available' : 'Unavailable'}
              </Badge>
            )}
          </div>
          {product.approval_status === 'PENDING' && (
            <p className="mt-2 text-xs text-muted-foreground">
              AVDAN is reviewing this product and its price. It goes live for customers once approved.
            </p>
          )}
          {product.approval_status === 'REJECTED' && (
            <p className="mt-2 text-xs text-destructive">
              Rejected{product.rejection_reason ? `: ${product.rejection_reason}` : '.'} Edit it to resubmit.
            </p>
          )}

          <div className="mt-3 flex items-center justify-between">
            <span className="text-lg font-bold text-foreground">
              {formatPrice(product.price_kobo)}
            </span>
            <span className="text-sm text-muted-foreground">
              {product.stock_qty} in stock
            </span>
          </div>
          {product.colors && product.colors.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">Colours: {product.colors.join(', ')}</p>
          )}
          {product.sizes && product.sizes.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {product.sizes
                .map((s) => {
                  const left = product.colors?.length
                    ? product.colors.reduce((n, c) => n + (product.variant_stock?.[`${s}|${c}`] ?? 0), 0)
                    : product.size_stock?.[s]
                  const price = product.size_prices?.[s]
                  return [s, price ? formatPrice(price) : null, left === undefined ? null : `${left} left`]
                    .filter(Boolean)
                    .join(' ')
                })
                .join(' · ')}
            </p>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between gap-2 border-t border-border p-3">
          <div className="flex items-center gap-2">
            <Switch
              checked={product.available}
              onCheckedChange={(checked) =>
                toggleAvailability({ id: product.id, available: checked })
              }
              disabled={toggling}
              aria-label={product.available ? 'Mark unavailable' : 'Mark available'}
            />
            <span className="text-xs text-muted-foreground">
              {product.available ? 'Available' : 'Unavailable'}
            </span>
          </div>

          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setEditOpen(true)}
              aria-label="Edit product"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
              aria-label="Delete product"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardFooter>
      </Card>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
            <DialogDescription>
              Update the details for &quot;{product.name}&quot;.
            </DialogDescription>
          </DialogHeader>
          <ProductForm product={product} onSuccess={() => setEditOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Product"
        description={`Are you sure you want to delete "${product.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => deleteProduct(product.id, { onSuccess: () => setDeleteOpen(false) })}
      />
    </>
  )
}

function ProductSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-44 rounded-lg" />
      ))}
    </div>
  )
}

/** `show` comes from the URL, so an alert can open the list already filtered. */
export function CatalogPage({ show }: { show?: string }) {
  const [addOpen, setAddOpen] = useState(false)
  const { data, isLoading, error, refetch } = useCatalog()
  const allProducts = data?.products ?? []
  const [query, setQuery] = useState('')
  // Filters as the vendor types; the whole catalogue is already loaded.
  const [filter, setFilter] = useState<StatusFilter>('all')
  useEffect(() => {
    const wanted = FILTERS.find((f) => f.value === show)
    if (wanted) setFilter(wanted.value)
  }, [show])
  const counts = statusCounts(allProducts)
  const needle = query.trim().toLowerCase()
  const products = allProducts.filter(
    (p) =>
      (filter === 'all' || statusOf(p) === filter) &&
      (!needle || `${p.name} ${p.description ?? ''}`.toLowerCase().includes(needle)),
  )
  const narrowed = needle !== '' || filter !== 'all'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isLoading
              ? 'Loading…'
              : narrowed
                ? `${products.length} of ${allProducts.length} products`
                : `${products.length} product${products.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Product
        </Button>
      </div>

      {!isLoading && allProducts.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your products"
              aria-label="Search your products"
              className="pl-9"
            />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full sm:w-64" aria-label="Filter products by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  <span className="flex w-full items-center gap-2">
                    {f.alert && counts[f.value] > 0 && (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden />
                    )}
                    <span>{f.label}</span>
                    <span className="ml-auto pl-4 tabular-nums text-muted-foreground">{counts[f.value]}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {isLoading && <ProductSkeletons />}

      {!isLoading && error && (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Failed to load products"
          description="There was a problem loading your product catalog. Please try again."
          action={{ label: 'Retry', onClick: () => refetch() }}
        />
      )}

      {!isLoading && !error && allProducts.length > 0 && products.length === 0 && (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching products"
          description={
            needle
              ? `Nothing matches "${query.trim()}"${filter !== 'all' ? ' in this filter' : ''}. Try a different word.`
              : 'No products in this filter.'
          }
          action={{ label: 'Clear filters', onClick: () => { setQuery(''); setFilter('all') } }}
        />
      )}

      {!isLoading && !error && allProducts.length === 0 && (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No products yet"
          description="Add your first product to start receiving orders."
          action={{ label: 'Add Product', onClick: () => setAddOpen(true) }}
        />
      )}

      {!isLoading && products.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Add product dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Product</DialogTitle>
            <DialogDescription>
              Fill in the details for your new product.
            </DialogDescription>
          </DialogHeader>
          <ProductForm onSuccess={() => setAddOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
