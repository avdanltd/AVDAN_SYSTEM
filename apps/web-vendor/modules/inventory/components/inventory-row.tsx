'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Pencil } from 'lucide-react'
import { Switch, cn } from '@avdan/ui'
import { StatusPill } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { useToggleAvailability } from '@/modules/catalog/hooks/use-toggle-availability'
import { ProductPhoto, ProductPrice } from '@/modules/catalog/components/product-parts'
import type { Product } from '@/modules/catalog/types'
import { stockState } from '../lib/inventory'
import { PriceDialog, StockDialog } from './stock-dialog'

export const ROW_COLS = 'gap-3 md:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_auto] md:items-center'

function statusPill(p: Product) {
  if (p.approval_status === 'PENDING') return <StatusPill tone="blue">Awaiting approval</StatusPill>
  if (p.approval_status === 'REJECTED') return <StatusPill tone="red">Rejected</StatusPill>
  const s = stockState(p)
  if (s === 'out') return <StatusPill tone="red">Out of stock</StatusPill>
  if (!p.available) return <StatusPill tone="neutral">Hidden</StatusPill>
  return s === 'low' ? <StatusPill tone="amber">Low stock</StatusPill> : <StatusPill tone="green">In stock</StatusPill>
}

const EditButton = ({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-primary disabled:opacity-50"
  >
    <Pencil className="h-4 w-4" aria-hidden />
  </button>
)

export function InventoryRow({ product, readOnly }: { product: Product; readOnly: boolean }) {
  const [editing, setEditing] = useState<'price' | 'stock' | null>(null)
  const toggle = useToggleAvailability()
  const state = stockState(product)
  // A product priced per size changes its prices in the product editor, not here.
  const pricedBySize = Object.keys(product.size_prices ?? {}).length > 0
  const pending = toggle.isPending && toggle.variables?.id === product.id
  return (
    <li className={cn('grid', ROW_COLS, 'border-b border-border px-4 py-3 last:border-b-0', state === 'out' && 'bg-destructive/5')}>
      <div className="flex min-w-0 items-center gap-3">
        <ProductPhoto product={product} className="h-12 w-12 rounded-lg" />
        <div className="min-w-0">
          <b className="block truncate">{product.name}</b>
          <small className="block truncate text-muted-foreground">
            {product.category_name ?? 'No category'} · {product.pricing_model === 'COMMISSION' ? `Commission ${product.commission_percent ?? ''}%` : 'Markup'}
          </small>
        </div>
      </div>

      <div>
        <small className="text-muted-foreground md:hidden">Price</small>
        <div className="flex items-center gap-1">
          <ProductPrice product={product} />
          {!pricedBySize && <EditButton label={`Change the price of ${product.name}`} disabled={readOnly} onClick={() => setEditing('price')} />}
        </div>
        {pricedBySize && (
          <Link className="text-xs text-primary underline" href={`${ROUTES.products}?editor=${encodeURIComponent(product.id)}`}>
            Prices are set per size. Edit the product.
          </Link>
        )}
      </div>

      <div>
        <small className="text-muted-foreground md:hidden">Stock</small>
        <div className="flex items-center gap-1">
          <b className={cn('tnum flex items-center gap-1', state !== 'in' && 'text-destructive')}>
            {state !== 'in' && <AlertTriangle className="h-4 w-4" aria-hidden />}
            {product.stock_qty}
          </b>
          <EditButton label={`Edit stock of ${product.name}`} disabled={readOnly} onClick={() => setEditing('stock')} />
        </div>
        <small className="tnum text-muted-foreground">{product.units_sold ?? 0} sold</small>
      </div>

      <div className="flex flex-col items-start gap-1">
        {statusPill(product)}
        {product.approval_status === 'REJECTED' && product.rejection_reason && <small className="text-warning">{product.rejection_reason}</small>}
      </div>

      <label className="flex min-h-11 items-center gap-2 text-sm md:w-28">
        <Switch
          checked={product.available}
          disabled={readOnly || pending}
          onCheckedChange={(available) => toggle.mutate({ id: product.id, available })}
          aria-label={`Show ${product.name} to customers`}
        />
        {pending ? 'Saving…' : product.available ? 'Active' : 'Hidden'}
      </label>

      {editing === 'price' && <PriceDialog product={product} onClose={() => setEditing(null)} />}
      {editing === 'stock' && <StockDialog product={product} onClose={() => setEditing(null)} />}
    </li>
  )
}
