import { Input, formatNaira, koboToNairaText, nairaTextToKobo } from '@avdan/ui'
import type { AdminProduct } from '../types'

export interface OptionRow {
  label: string
  vendor: number
  shown: number
  final: number
  /** The largest discount (kobo) this size can take before the vendor would be paid less. */
  maxDiscount: number
  valid: boolean
}

export interface DiscountDraft {
  on: boolean
  type: 'FIXED' | 'PERCENT'
  /** Whole percent, or kobo for FIXED. */
  value: number
}

const CELL =
  'px-3 py-2 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:before:text-xs max-sm:before:font-normal max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]'

export function hasOptions(product: AdminProduct): boolean {
  return Object.keys(product.size_prices ?? {}).length > 0
}

/** What each size or unit would sell for. The markup added to the cheapest is added to all of
 * them, unless a size has its own shown price. Commission products keep the vendor's prices. */
export function priceOptions(
  product: AdminProduct,
  baseShownKobo: number,
  overrides: Record<string, string>,
  discount: DiscountDraft,
): OptionRow[] {
  const markup = baseShownKobo - product.vendor_price_kobo
  return Object.entries(product.size_prices ?? {}).map(([label, o]) => {
    const typed = overrides[label]?.trim()
    const override = typed ? (nairaTextToKobo(typed) ?? NaN) : null
    const shown = product.pricing_model === 'COMMISSION' ? o.shown : (override ?? o.vendor + markup)
    let final = shown
    if (discount.on && discount.value > 0) {
      final = discount.type === 'PERCENT' ? shown - Math.floor((shown * discount.value) / 100) : shown - discount.value
    }
    const valid = Number.isFinite(shown) && shown >= o.vendor && final >= o.vendor
    return { label, vendor: o.vendor, shown, final, maxDiscount: Math.max(shown - o.vendor, 0), valid }
  })
}

/** For a listed product priced per size: the size whose customer price is the product's own price
 * (the one the API takes its platform gain from), so a list row's figures all belong together. */
export function listedOption(product: AdminProduct): { label: string; vendor: number } | null {
  const vendor = product.price_kobo - product.markup_kobo
  const match = Object.entries(product.size_prices ?? {}).find(
    ([, o]) => o.price === product.price_kobo && o.vendor === vendor,
  )
  return match ? { label: match[0], vendor } : null
}

/** The size whose figures the server saves as the product's own price: the lowest shown price,
 * which is also the lowest after the (same) discount. Null while a shown price is unusable. */
export function cheapestOption(rows: OptionRow[]): OptionRow | null {
  if (rows.length === 0 || rows.some((r) => !Number.isFinite(r.shown) || r.shown < r.vendor)) return null
  return rows.reduce((best, r) => (r.shown < best.shown || (r.shown === best.shown && r.vendor < best.vendor) ? r : best))
}

/** The shown price for each size that differs from the shared markup, as the server expects. */
export function overridePayload(
  product: AdminProduct,
  baseShownKobo: number,
  overrides: Record<string, string>,
): Record<string, number> {
  if (product.pricing_model === 'COMMISSION') return {}
  const markup = baseShownKobo - product.vendor_price_kobo
  const out: Record<string, number> = {}
  for (const [label, o] of Object.entries(product.size_prices ?? {})) {
    const typed = overrides[label]?.trim()
    if (!typed) continue
    const shown = nairaTextToKobo(typed) ?? NaN
    if (Number.isFinite(shown) && shown !== o.vendor + markup) out[label] = shown
  }
  return out
}

/** Starting overrides for an already-approved product: only the sizes priced away from the markup. */
export function initialOverrides(product: AdminProduct): Record<string, string> {
  if (product.pricing_model === 'COMMISSION') return {}
  const options = Object.values(product.size_prices ?? {})
  if (options.length === 0) return {}
  const base = Math.min(...options.map((o) => o.shown))
  const markup = base - product.vendor_price_kobo
  return Object.fromEntries(
    Object.entries(product.size_prices ?? {})
      .filter(([, o]) => o.shown !== o.vendor + markup)
      .map(([label, o]) => [label, koboToNairaText(o.shown)]),
  )
}

/** Each size or unit with the vendor's price, the price shown before any discount, and what
 * customers pay. A size's shown price can be typed over (markup products). */
export function OptionPricingTable({
  product,
  rows,
  overrides,
  onOverride,
  discountOn,
}: {
  product: AdminProduct
  rows: OptionRow[]
  overrides: Record<string, string>
  onOverride: (label: string, value: string) => void
  discountOn: boolean
}) {
  const commission = product.pricing_model === 'COMMISSION'
  const bad = rows.filter((r) => !r.valid)
  return (
    <div className="space-y-2">
      <h2 className="text-base font-bold">Price for each size or unit</h2>
      <p className="text-xs text-muted-foreground">
        {commission
          ? 'The vendor set each selling price. A discount comes out of AVDAN’s share.'
          : 'The markup above is added to every size. Type a price in “Shown price” to set a size by itself.'}
      </p>
      <div className="rounded-xl border border-border sm:overflow-x-auto">
        <table className="tnum w-full text-sm max-sm:block">
          <thead className="bg-secondary text-left text-xs text-muted-foreground max-sm:sr-only">
            <tr>
              <th className="px-3 py-2 font-medium">Size</th>
              <th className="px-3 py-2 font-medium">Vendor price</th>
              <th className="px-3 py-2 font-medium">Shown price (₦)</th>
              {discountOn && <th className="px-3 py-2 font-medium">Customers pay</th>}
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-border max-sm:block max-sm:py-2 max-sm:first:border-t-0">
                <td className={`${CELL} font-bold`}>{r.label}</td>
                <td data-label="Vendor price" className={CELL}>{formatNaira(r.vendor)}</td>
                <td data-label="Shown price" className={CELL}>
                  {commission ? (
                    formatNaira(r.shown)
                  ) : (
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={r.vendor / 100}
                      step="0.01"
                      aria-label={`Shown price for ${r.label}`}
                      className={`h-11 w-32 ${r.valid ? '' : 'border-destructive'}`}
                      aria-invalid={!r.valid}
                      value={overrides[r.label] ?? ''}
                      placeholder={Number.isFinite(r.shown) ? String(r.shown / 100) : ''}
                      onChange={(e) => onOverride(r.label, e.target.value)}
                    />
                  )}
                </td>
                {discountOn && (
                  <td data-label="Customers pay" className={`${CELL} font-medium ${r.final < r.vendor ? 'text-destructive' : ''}`}>
                    {formatNaira(r.final)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bad.map((r) => (
        <p key={r.label} className="text-sm text-destructive">
          {r.label}: the vendor must still be paid {formatNaira(r.vendor)}. The biggest discount for this size is{' '}
          {formatNaira(r.maxDiscount)}.
        </p>
      ))}
    </div>
  )
}
