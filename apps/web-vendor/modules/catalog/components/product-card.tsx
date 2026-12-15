'use client'

import { Pencil, Trash2 } from 'lucide-react'
import { Switch } from '@avdan/ui'
import { formatNaira } from '@/components/ui-vendor'
import type { Product } from '../types'
import { ProductPerks, ProductPhoto, ProductPrice, ProductStatusPill, sizeLines } from './product-parts'

export interface ProductActions {
  readOnly: boolean
  pendingAvailability: string | null
  failedAvailability: string | null
  onToggle: (product: Product, available: boolean) => void
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}

const REVIEW_COPY = 'AVDAN is reviewing this product and its price. It goes live for customers once approved.'

function Approval({ product }: { product: Product }) {
  if (product.approval_status === 'PENDING') return <p className="rounded-lg bg-info-muted px-3 py-2 text-xs">{REVIEW_COPY}</p>
  if (product.approval_status === 'REJECTED')
    return (
      <p className="rounded-lg bg-warning-muted px-3 py-2 text-xs" role="status">
        <b>Rejected{product.rejection_reason ? `: ${product.rejection_reason}` : '.'}</b> Edit it to resubmit.
      </p>
    )
  return null
}

function Availability({ product, actions }: { product: Product; actions: ProductActions }) {
  const pending = actions.pendingAvailability === product.id
  return (
    <div className="flex items-center gap-2 text-sm">
      <Switch
        checked={product.available}
        disabled={actions.readOnly || pending}
        onCheckedChange={(v) => actions.onToggle(product, v)}
        aria-label={`Availability of ${product.name}`}
        className="min-h-6"
      />
      <span>{pending ? 'Saving…' : product.available ? 'Active' : 'Hidden'}</span>
      {actions.failedAvailability === product.id && (
        <span role="alert" className="text-xs text-destructive">
          Could not change it. Try again.
        </span>
      )}
    </div>
  )
}

export function ProductCard({ product, actions }: { product: Product; actions: ProductActions }) {
  const lines = sizeLines(product)
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <ProductPhoto product={product} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ProductStatusPill product={product} />
          <small className="tnum text-muted-foreground">{product.stock_qty} in stock</small>
        </div>
        <h3 className="line-clamp-2 text-base font-bold">{product.name}</h3>
        {product.description && <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>}
        <ProductPrice product={product} className="text-lg" />
        <ProductPerks product={product} />
        {product.colors && product.colors.length > 0 && (
          <small className="text-muted-foreground">Colours · {product.colors.join(', ')}</small>
        )}
        {lines.length > 0 && (
          <ul className="space-y-1 text-sm">
            {lines.map((l) => (
              <li key={l.size} className="flex justify-between gap-2">
                <b>{l.size}</b>
                <span className="tnum text-muted-foreground">
                  {[l.price != null ? formatNaira(l.price) : null, l.left != null ? `${l.left} left` : null].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Approval product={product} />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2">
        <Availability product={product} actions={actions} />
        <div className="flex">
          <button
            type="button"
            onClick={() => actions.onEdit(product)}
            disabled={actions.readOnly}
            aria-label={`Edit ${product.name}`}
            className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => actions.onDelete(product)}
            disabled={actions.readOnly}
            aria-label={`Delete ${product.name}`}
            className="grid h-11 w-11 place-items-center rounded-full text-destructive hover:bg-destructive/10 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  )
}

export function ProductTable({
  products,
  actions,
  sort,
  descending,
  onSort,
}: {
  products: Product[]
  actions: ProductActions
  sort: 'name' | 'price' | 'stock'
  descending: boolean
  onSort: (key: 'name' | 'price' | 'stock') => void
}) {
  const head = (key: 'name' | 'price' | 'stock', label: string) => (
    <button
      type="button"
      onClick={() => onSort(key)}
      className="min-h-11 text-left font-bold hover:text-primary"
      aria-label={`Sort by ${label}${sort === key ? (descending ? ', descending' : ', ascending') : ''}`}
    >
      {label}
      {sort === key && <span aria-hidden>{descending ? ' ↓' : ' ↑'}</span>}
    </button>
  )
  const cols = 'gap-3 md:grid-cols-[minmax(0,2.4fr)_1fr_0.8fr_1fr_1.3fr] md:items-center'
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card" aria-label="Products table">
      <div className={`${cols} hidden border-b border-border bg-secondary/50 px-4 text-sm md:grid`}>
        {head('name', 'Product')}
        {head('price', 'Price')}
        {head('stock', 'Stock')}
        <b>Status</b>
        <b>Availability</b>
      </div>
      <ul>
        {products.map((p) => (
          <li key={p.id} className={`grid ${cols} border-b border-border px-4 py-3 last:border-b-0`}>
            <div className="flex min-w-0 items-center gap-3">
              <ProductPhoto product={p} className="h-12 w-12 rounded-lg" />
              <div className="min-w-0">
                <b className="block truncate">{p.name}</b>
                <small className="block truncate text-muted-foreground">
                  {p.category_name ?? 'No category'} · {p.pricing_model === 'COMMISSION' ? 'Commission' : 'Markup'}
                </small>
                {p.approval_status === 'REJECTED' && p.rejection_reason && (
                  <small className="block text-warning">Rejected: {p.rejection_reason}</small>
                )}
              </div>
            </div>
            <div>
              <ProductPrice product={p} />
              <ProductPerks product={p} />
            </div>
            <span className="tnum">{p.stock_qty}</span>
            <div>
              <ProductStatusPill product={p} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Availability product={p} actions={actions} />
              <div className="flex">
                <button
                  type="button"
                  onClick={() => actions.onEdit(p)}
                  disabled={actions.readOnly}
                  aria-label={`Edit ${p.name}`}
                  className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:bg-secondary disabled:opacity-50"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => actions.onDelete(p)}
                  disabled={actions.readOnly}
                  aria-label={`Delete ${p.name}`}
                  className="grid h-11 w-11 place-items-center rounded-full text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
