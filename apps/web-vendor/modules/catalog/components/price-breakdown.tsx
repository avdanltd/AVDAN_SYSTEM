import { formatNaira } from '@/components/ui-vendor'
import type { Product } from '../types'

/**
 * What a sale pays. On commission the server is the authority: for an unchanged product its
 * commission_percent and vendor_earning_kobo are shown; for an edited price this is an estimate
 * with the same whole-kobo rounding as the API (the cut rounds down), and the server confirms on save.
 */
export function PriceBreakdown({
  model,
  priceKobo,
  percent,
  product,
}: {
  model: 'MARKUP' | 'COMMISSION'
  priceKobo: number | null
  percent: number | null | undefined
  /** The saved product, when editing. */
  product?: Product
}) {
  if (model === 'MARKUP') {
    return (
      <div className="space-y-1 rounded-xl border border-border bg-secondary/50 p-4 text-sm" aria-live="polite">
        <div className="flex justify-between gap-3">
          <span>You receive per unit</span>
          <b className="tnum">{priceKobo === null ? '—' : formatNaira(priceKobo)}</b>
        </div>
        <p className="text-xs text-muted-foreground">AVDAN reviews it and sets the price customers pay. You never need to work that out.</p>
      </div>
    )
  }
  const unchanged = product?.pricing_model === 'COMMISSION' && priceKobo === product.price_kobo && product.vendor_earning_kobo != null
  if (priceKobo === null) return <p className="text-sm text-muted-foreground">Enter a price to see what you receive.</p>
  if (!unchanged && (percent === null || percent === undefined)) {
    return <p className="text-sm text-muted-foreground">Choose a category to see its commission.</p>
  }
  const rate = unchanged ? (product?.commission_percent ?? percent ?? 0) : (percent ?? 0)
  const earning = unchanged ? (product?.vendor_earning_kobo ?? 0) : priceKobo - Math.floor((priceKobo * rate) / 100)
  return (
    <div className="space-y-1 rounded-xl border border-border bg-secondary/50 p-4 text-sm" aria-live="polite">
      <div className="flex justify-between gap-3">
        <span>Customer pays</span>
        <b className="tnum">{formatNaira(priceKobo)}</b>
      </div>
      <div className="flex justify-between gap-3">
        <span>Commission · {rate}%</span>
        <span className="tnum">−{formatNaira(priceKobo - earning)}</span>
      </div>
      <div className="flex justify-between gap-3 border-t border-border pt-1">
        <span>You receive per unit</span>
        <b className="tnum text-success">{formatNaira(earning)}</b>
      </div>
      <p className="text-xs text-muted-foreground">
        {unchanged ? 'Confirmed by AVDAN.' : 'An estimate. AVDAN confirms the exact amount when you save.'} The commission is set per category.
      </p>
    </div>
  )
}
