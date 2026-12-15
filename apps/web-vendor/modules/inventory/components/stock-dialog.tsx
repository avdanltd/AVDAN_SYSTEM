'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button, Input } from '@avdan/ui'
import { Notice, ResponsiveDialog, formatNaira } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { nairaTextToKobo, parseWholeCount, koboToNairaText } from '@/modules/catalog/lib/money'
import { onDeal } from '@/modules/catalog/lib/staged-changes'
import type { Product } from '@/modules/catalog/types'
import { useUpdatePrice, useUpdateStock } from '../hooks/use-update-inventory'
import { stockLayout } from '../lib/inventory'

const REVIEW_WARNING = 'A new price goes to AVDAN for review. The product is hidden until approved.'
const WHOLE = 'Enter a whole number of 0 or more.'

/** One product's price in a dialog: validated as exact kobo before anything is sent. */
export function PriceDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const price = useUpdatePrice()
  const [text, setText] = useState(koboToNairaText(product.price_kobo))
  const [failed, setFailed] = useState<string | null>(null)
  const kobo = nairaTextToKobo(text)
  const invalid = kobo === null
  const unchanged = kobo === product.price_kobo
  const losesDeal = onDeal(product) && product.pricing_model === 'COMMISSION'
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Change price"
      description={product.name}
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="min-h-11"
            disabled={invalid || unchanged || price.isPending}
            onClick={() => {
              if (kobo === null) return
              setFailed(null)
              price.mutate({ id: product.id, price_kobo: kobo }, { onSuccess: onClose, onError: (e) => setFailed(e.message || 'Could not save this update.') })
            }}
          >
            {price.isPending ? 'Saving…' : 'Save and send for review'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {product.approval_status !== 'PENDING' && <Notice tone="gold">{REVIEW_WARNING}</Notice>}
        {losesDeal && <Notice tone="gold">Changing this commission price removes the platform deal.</Notice>}
        <label className="block space-y-1.5 text-sm font-bold">
          {product.pricing_model === 'COMMISSION' ? 'Customer price (₦)' : 'You receive (₦)'}
          <Input className="h-11 font-normal" inputMode="decimal" autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-invalid={invalid} />
        </label>
        {invalid && <p role="alert" className="text-xs font-medium text-destructive">Enter at least ₦1 with at most two decimals, no commas.</p>}
        {failed && <Notice tone="red" urgent>Could not save this update. Your entry is still here. {failed}</Notice>}
        <p className="text-xs text-muted-foreground">Now {formatNaira(product.price_kobo)}.</p>
      </div>
    </ResponsiveDialog>
  )
}

/**
 * Stock for one product: a single number, one per size, or a size by colour grid. Only whole
 * numbers of 0 or more are accepted; the vendor's own price and review state are never touched.
 */
export function StockDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const stock = useUpdateStock()
  const layout = stockLayout(product)
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(layout.fields.map((f) => [f.key, String(f.value)])))
  const [failed, setFailed] = useState<string | null>(null)
  const parsed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, parseWholeCount(v)]))
  const bad = Object.values(parsed).some((n) => n === null)
  const total = Object.values(parsed).reduce<number>((s, n) => s + (n ?? 0), 0)
  const colourOnlyBroken = (product.colors?.length ?? 0) > 0 && layout.kind !== 'matrix'

  const numbers = parsed as Record<string, number>
  const input = (key: string, label: string) => (
    <label key={key} className="block space-y-1 text-xs font-medium text-muted-foreground">
      {label}
      <Input
        className="h-11 text-sm text-foreground"
        inputMode="numeric"
        value={values[key] ?? ''}
        onChange={(e) => setValues({ ...values, [key]: e.target.value })}
        aria-invalid={parsed[key] === null}
      />
    </label>
  )

  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={layout.kind === 'single' ? 'Edit stock' : layout.kind === 'sizes' ? 'Stock by size' : 'Stock by size and colour'}
      description={product.name}
      wide={layout.kind === 'matrix'}
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="min-h-11"
            disabled={bad || stock.isPending || colourOnlyBroken}
            onClick={() => {
              setFailed(null)
              const body =
                layout.kind === 'matrix' ? { variant_stock: numbers } : layout.kind === 'sizes' ? { size_stock: numbers } : { stock_qty: numbers.total }
              stock.mutate({ id: product.id, ...body }, { onSuccess: onClose, onError: (e) => setFailed(e.message || 'Could not save this update.') })
            }}
          >
            {stock.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {colourOnlyBroken && (
          <Notice tone="gold" action={<Link className="font-medium text-primary underline" href={`${ROUTES.products}?editor=${product.id}`}>Open editor</Link>}>
            This product has colours but no stock per colour yet. Set it in the product editor.
          </Notice>
        )}
        {layout.kind === 'single' && input('total', 'Units in stock')}
        {layout.kind === 'sizes' && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{layout.fields.map((f) => input(f.key, f.label))}</div>}
        {layout.kind === 'matrix' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-sm">
              <thead>
                <tr>
                  <th className="p-1 text-left text-xs text-muted-foreground" scope="col">Size</th>
                  {layout.colours.map((c) => (
                    <th key={c} scope="col" className="p-1 text-left text-xs text-muted-foreground">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {layout.sizes.map((size) => (
                  <tr key={size}>
                    <th scope="row" className="p-1 text-left font-bold">{size || '—'}</th>
                    {layout.colours.map((c) => {
                      const key = `${size}|${c}`
                      return (
                        <td key={c} className="p-1">
                          {key in values ? (
                            <Input
                              className="h-11"
                              inputMode="numeric"
                              aria-label={`${size || 'Stock'} ${c}`}
                              value={values[key]}
                              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                              aria-invalid={parsed[key] === null}
                            />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {bad && <p role="alert" className="text-xs font-medium text-destructive">{WHOLE}</p>}
        {layout.kind !== 'single' && <p className="tnum text-sm text-muted-foreground">Total · {bad ? '—' : total} units</p>}
        {failed && <Notice tone="red" urgent>Could not save this update. Your entries are still here. {failed}</Notice>}
      </div>
    </ResponsiveDialog>
  )
}
