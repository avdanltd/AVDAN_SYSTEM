'use client'

import { useState } from 'react'
import { Button, FilterSelect, InlineError, Label, Panel } from '@avdan/ui'
import { useCategories } from '@/modules/categories/hooks/use-categories'
import { useReviewProduct } from '../hooks/use-review-product'
import type { AdminProduct } from '../types'
import { ProductPhoto } from './product-photo'

const NONE = '__none__'

/**
 * What an admin needs to judge a listing before approving it: every photo at a readable size, the
 * name and the vendor's own description word for word, and the category, which can be corrected
 * here at any time (a wrong category is the vendor's most common mistake).
 */
export function ProductDetails({ product, readOnly, onCategorySaved }: {
  product: AdminProduct
  readOnly: boolean
  onCategorySaved: (product: AdminProduct) => void
}) {
  const [active, setActive] = useState(0)
  const [category, setCategory] = useState(product.category_id ?? NONE)
  // What the server has now (this dialog holds a snapshot of the row, so track our own saves).
  const [saved, setSaved] = useState(product.category_id ?? NONE)
  const { setCategory: saveCategory } = useReviewProduct()
  const { data: categories, isError: categoriesFailed, refetch: refetchCategories } = useCategories()

  const images = product.image_urls
  const all = (categories ?? []).filter((c) => c.active)
  const byId = new Map(all.map((c) => [c.id, c]))
  const label = (id: string): string => {
    const c = byId.get(id)
    if (!c) return ''
    const parent = c.parent_id ? byId.get(c.parent_id) : undefined
    return parent ? `${parent.name} › ${c.name}` : c.name
  }
  const options = all.map((c) => ({ id: c.id, label: label(c.id) })).sort((a, b) => a.label.localeCompare(b.label))
  const changed = category !== saved
  // A product can still sit in a category that has since been deactivated.
  const orphan = category !== NONE && !byId.has(category)

  return (
    <>
      <Panel className="space-y-4">
        <h2 className="text-base font-bold">Product information</h2>
        <div className="space-y-2">
          <ProductPhoto
            key={images[active] ?? 'none'}
            url={images[Math.min(active, images.length - 1)]}
            alt={product.name}
            showLabel
            className="h-72 w-full object-contain max-sm:h-56"
          />
          {images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {images.map((url, i) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === active}
                  className={`overflow-hidden rounded-xl border-2 p-0.5 ${i === active ? 'border-info' : 'border-transparent'}`}
                >
                  <ProductPhoto url={url} alt="" className="h-14 w-14" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p className="font-bold [overflow-wrap:anywhere]">{product.name}</p>
          {product.description?.trim() ? (
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {product.description}
            </p>
          ) : (
            <p className="text-sm text-warning">The vendor wrote no description.</p>
          )}
        </div>

        <div className="flex justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">Available stock</span>
          <span className="tnum font-bold">{product.stock_qty}</span>
        </div>

        {!product.colors?.length && product.sizes && product.sizes.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm font-bold">Sizes and stock</p>
            <div className="flex flex-wrap gap-1.5">
              {product.sizes.map((s) => (
                <span key={s} className="tnum rounded-lg border border-border px-2 py-1 text-xs font-medium">
                  {s}
                  {product.size_stock?.[s] !== undefined && `: ${product.size_stock[s]}`}
                </span>
              ))}
            </div>
          </div>
        )}

        {product.colors && product.colors.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm font-bold">Colours and stock</p>
            <div className="flex flex-wrap gap-1.5">
              {product.colors.map((c) => (
                <span key={c} className="rounded-lg border border-border px-2 py-1 text-xs font-medium">
                  {c}
                </span>
              ))}
            </div>
            <VariantGrid product={product} />
          </div>
        )}
      </Panel>

      <Panel className="space-y-2">
        <h2 className="text-base font-bold">Category</h2>
        {readOnly ? (
          <p className="text-sm">{product.category_name ?? 'No category'}</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">Saved separately from the price.</p>
            {categoriesFailed && <InlineError message="Couldn't load categories." onRetry={() => void refetchCategories()} />}
            <div className="flex flex-wrap items-center gap-2">
              <Label className="sr-only">Category</Label>
              <FilterSelect
                label="Category"
                className="min-w-48 flex-1"
                value={category}
                onChange={setCategory}
                options={[
                  { value: NONE, label: 'No category' },
                  ...(orphan ? [{ value: category, label: `${product.category_name ?? 'Current category'} (inactive)` }] : []),
                  ...options.map((o) => ({ value: o.id, label: o.label })),
                ]}
              />
              <Button
                variant="outline"
                className="min-h-11"
                disabled={!changed || saveCategory.isPending}
                onClick={() =>
                  saveCategory.mutate(
                    { id: product.id, categoryId: category === NONE ? null : category },
                    { onSuccess: (updated) => { setSaved(category); onCategorySaved(updated) } },
                  )
                }
              >
                {saveCategory.isPending ? 'Saving…' : 'Save category'}
              </Button>
            </div>
          </>
        )}
      </Panel>
    </>
  )
}

/** Units per size (rows) and colour (columns). A product with colours but no sizes is one row. */
function VariantGrid({ product }: { product: AdminProduct }) {
  const colors = product.colors ?? []
  const stock = product.variant_stock ?? {}
  const sizes = product.sizes && product.sizes.length > 0 ? product.sizes : ['']
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="tnum w-full text-xs">
        <thead className="bg-secondary text-left text-muted-foreground">
          <tr>
            <th className="px-2 py-1.5 font-medium">{sizes[0] === '' ? '' : 'Size'}</th>
            {colors.map((c) => (
              <th key={c} className="px-2 py-1.5 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sizes.map((s) => (
            <tr key={s || 'all'} className="border-t border-border">
              <td className="px-2 py-1.5 font-medium">{s || 'All'}</td>
              {colors.map((c) => (
                <td key={c} className="px-2 py-1.5">
                  {stock[`${s}|${c}`] ?? 0}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
