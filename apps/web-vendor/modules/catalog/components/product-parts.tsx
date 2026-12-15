import { Package } from 'lucide-react'
import { cn } from '@avdan/ui'
import { StatusPill, formatNaira, type PillTone } from '@/components/ui-vendor'
import { BADGE_LABEL, badgeOf, type ProductBadge } from '../lib/product-status'
import { onDeal } from '../lib/staged-changes'
import type { Product } from '../types'

const TONE: Record<ProductBadge, PillTone> = {
  available: 'green',
  low: 'amber',
  out_of_stock: 'red',
  unavailable: 'neutral',
  awaiting: 'blue',
  rejected: 'red',
}

export function ProductStatusPill({ product }: { product: Product }) {
  const badge = badgeOf(product)
  return <StatusPill tone={TONE[badge]}>{BADGE_LABEL[badge]}</StatusPill>
}

export function ProductPhoto({ product, className }: { product: Pick<Product, 'image_urls' | 'name'>; className?: string }) {
  const src = product.image_urls[0]
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- uploads live on the storage host
    <img src={src} alt="" className={cn('shrink-0 bg-secondary object-cover', className)} />
  ) : (
    <div className={cn('grid shrink-0 place-items-center bg-secondary text-muted-foreground', className)} aria-hidden>
      <Package className="h-5 w-5" />
    </div>
  )
}

/** "From" the lowest size price, or the single price. A deal shows the original struck through beside the discounted price. */
export function ProductPrice({ product, className }: { product: Product; className?: string }) {
  const priced = Object.keys(product.size_prices ?? {}).length > 0
  return (
    <span className={cn('tnum inline-flex flex-wrap items-baseline gap-x-2', className)}>
      <b>
        {priced && <span className="font-normal text-muted-foreground">From </span>}
        {formatNaira(product.price_kobo)}
      </b>
      {onDeal(product) && product.compare_at_price_kobo != null && (
        <s className="text-sm text-muted-foreground" aria-label={`Original price ${formatNaira(product.compare_at_price_kobo)}`}>
          {formatNaira(product.compare_at_price_kobo)}
        </s>
      )}
    </span>
  )
}

/** Read-only: the platform sets deals and delivery fees, vendors cannot change them. */
export function ProductPerks({ product }: { product: Product }) {
  const fee = product.special_delivery_fee_kobo ?? 0
  if (!onDeal(product) && fee <= 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {onDeal(product) && <StatusPill tone="purple">On platform deal</StatusPill>}
      {fee > 0 && <span className="text-muted-foreground">Special delivery fee {formatNaira(fee)} per unit, paid by the customer.</span>}
    </div>
  )
}

/** Per-size lines: "42 · ₦18,000 · 3 left". Reads size_prices and size_stock / variant_stock as the server sent them. */
export function sizeLines(p: Product): { size: string; price: number | undefined; left: number | undefined }[] {
  return (p.sizes ?? []).map((size) => {
    const left = p.colors?.length
      ? p.colors.reduce((n, c) => n + (p.variant_stock?.[`${size}|${c}`] ?? 0), 0)
      : p.size_stock?.[size]
    return { size, price: p.size_prices?.[size], left }
  })
}
