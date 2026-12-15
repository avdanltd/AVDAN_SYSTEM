import { formatNaira } from '@/components/ui-vendor'
import { ProductPhoto } from './product-parts'
import { onDeal } from '../lib/staged-changes'
import type { Product } from '../types'

/** What the product looks like to customers. Markup prices are set by AVDAN after review, so none is shown until then. */
export function CustomerPreview({
  name,
  description,
  imageUrls,
  priceKobo,
  model,
  options,
  product,
}: {
  name: string
  description: string
  imageUrls: string[]
  priceKobo: number | null
  model: 'MARKUP' | 'COMMISSION'
  options: string[]
  product?: Product
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card" aria-label="Customer preview">
      <ProductPhoto product={{ image_urls: imageUrls, name }} className="aspect-[4/3] w-full" />
      <div className="space-y-1 p-4">
        <h3 className="text-base font-bold">{name.trim() || 'Product name'}</h3>
        <p className="tnum font-bold">
          {model === 'COMMISSION' && priceKobo !== null ? (
            <>
              {formatNaira(priceKobo)}
              {product && onDeal(product) && product.compare_at_price_kobo != null && priceKobo === product.price_kobo && (
                <s className="ml-2 text-sm font-normal text-muted-foreground">{formatNaira(product.compare_at_price_kobo)}</s>
              )}
            </>
          ) : (
            <span className="font-normal text-muted-foreground">Customer price set after review</span>
          )}
        </p>
        {options.length > 0 && <p className="text-sm text-muted-foreground">{options.join(' · ')}</p>}
        {description.trim() && <p className="line-clamp-4 text-sm text-muted-foreground">{description.trim()}</p>}
      </div>
    </article>
  )
}
