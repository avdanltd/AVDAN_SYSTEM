'use client'

import { AlertTriangle, Package } from 'lucide-react'
import { Badge, Card, Switch, cn } from '@avdan/ui'
import { formatPrice } from '@/lib/format'
import { useToggleAvailability } from '@/modules/catalog/hooks/use-toggle-availability'
import type { Product } from '@/modules/catalog/types'
import { useUpdatePrice, useUpdateStock } from '../hooks/use-update-inventory'
import { stockState } from '../lib/inventory'
import { InlineEdit } from './inline-edit'

const STATE = {
  in: { label: 'In stock', className: 'bg-success-muted text-success' },
  low: { label: 'Low stock', className: 'bg-destructive/10 text-destructive' },
  out: { label: 'Out of stock', className: 'bg-destructive text-destructive-foreground' },
} as const

export function InventoryRow({ product }: { product: Product }) {
  const price = useUpdatePrice()
  const stock = useUpdateStock()
  const { mutate: toggle, isPending: toggling } = useToggleAvailability()
  const state = stockState(product)
  const colours = product.colors ?? []
  const byColour = colours.length > 0 && Object.keys(product.variant_stock ?? {}).length > 0
  const perSize = byColour || Object.keys(product.size_stock ?? {}).length > 0
  // A product priced per size changes its prices in the product form, not here.
  const pricedBySize = Object.keys(product.size_prices ?? {}).length > 0
  const stockFields = byColour
    ? Object.entries(product.variant_stock ?? {}).map(([key, value]) => ({
        key,
        label: key.split('|').filter(Boolean).join(' · '),
        value,
      }))
    : (product.sizes ?? []).map((s) => ({ key: s, label: s, value: product.size_stock?.[s] ?? 0 }))
  const image = product.image_urls[0]

  return (
    <Card
      className={cn(
        'grid gap-4 p-4 shadow-card md:grid-cols-[minmax(0,2fr)_1fr_1fr_auto_auto] md:items-center',
        state !== 'in' && 'border-destructive/50',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploads live on the API host
          <img src={image} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-muted">
            <Package className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{product.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {product.category_name ?? 'No category'} ·{' '}
            {product.pricing_model === 'COMMISSION' ? `Commission ${product.commission_percent}%` : 'Markup'}
          </p>
          {product.approval_status === 'PENDING' && <p className="text-xs text-muted-foreground">Awaiting approval</p>}
          {product.approval_status === 'REJECTED' && <p className="text-xs text-destructive">Rejected</p>}
        </div>
      </div>

      <div>
        <p className="text-xs text-muted-foreground">Price</p>
        {pricedBySize ? (
          <>
            <span className="font-bold">from {formatPrice(product.price_kobo)}</span>
            <p className="text-xs text-muted-foreground">Each size has its own price. Edit the product to change them.</p>
          </>
        ) : (
        <InlineEdit
          label={`Change the price of ${product.name}`}
          fields={[{ key: 'naira', label: '₦', value: product.price_kobo / 100 }]}
          step={0.01}
          note="A new price goes to AVDAN for review. The product is hidden until approved."
          saving={price.isPending}
          onSave={({ naira }, done) => {
            const price_kobo = Math.round((naira ?? 0) * 100)
            if (price_kobo === product.price_kobo || price_kobo <= 0) return done()
            price.mutate({ id: product.id, price_kobo }, { onSuccess: done })
          }}
        >
          <span className="font-bold">{formatPrice(product.price_kobo)}</span>
        </InlineEdit>
        )}
      </div>

      <div>
        <p className="text-xs text-muted-foreground">Number in stock</p>
        <InlineEdit
          label={`Change the stock of ${product.name}`}
          fields={
            perSize ? stockFields : [{ key: 'total', label: 'Units', value: product.stock_qty }]
          }
          saving={stock.isPending}
          onSave={(values, done) =>
            stock.mutate(
              byColour
                ? { id: product.id, variant_stock: values }
                : perSize
                  ? { id: product.id, size_stock: values }
                  : { id: product.id, stock_qty: values.total },
              { onSuccess: done },
            )
          }
        >
          <span className={cn('flex items-center gap-1 font-bold', state !== 'in' && 'text-destructive')}>
            {state !== 'in' && <AlertTriangle className="h-4 w-4" aria-hidden />}
            {product.stock_qty}
          </span>
        </InlineEdit>
        <p className="mt-0.5 text-xs text-muted-foreground">{product.units_sold ?? 0} sold</p>
      </div>

      <Badge className={cn('w-fit border-transparent hover:opacity-100', STATE[state].className)}>
        {STATE[state].label}
      </Badge>

      <label className="flex w-28 items-center gap-2 text-sm">
        <Switch
          checked={product.available}
          onCheckedChange={(available) => toggle({ id: product.id, available })}
          disabled={toggling}
          aria-label={`Show ${product.name} to customers`}
        />
        {product.available ? 'Active' : 'Hidden'}
      </label>
    </Card>
  )
}
