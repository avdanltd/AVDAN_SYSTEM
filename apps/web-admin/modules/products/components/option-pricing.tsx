import { Input, Label } from '@avdan/ui'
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

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}`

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
    const override = typed ? Math.round(Number(typed) * 100) : null
    const shown = product.pricing_model === 'COMMISSION' ? o.shown : (override ?? o.vendor + markup)
    let final = shown
    if (discount.on && discount.value > 0) {
      final = discount.type === 'PERCENT' ? shown - Math.floor((shown * discount.value) / 100) : shown - discount.value
    }
    const valid = Number.isFinite(shown) && shown >= o.vendor && final >= o.vendor
    return { label, vendor: o.vendor, shown, final, maxDiscount: Math.max(shown - o.vendor, 0), valid }
  })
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
    const shown = Math.round(Number(typed) * 100)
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
      .map(([label, o]) => [label, String(o.shown / 100)]),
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
      <Label>Price for each size or unit</Label>
      <p className="text-xs text-muted-foreground">
        {commission
          ? 'The vendor set each selling price. A discount comes out of AVDAN’s share.'
          : 'The markup above is added to every size. Type a price in “Shown price” to set a size by itself.'}
      </p>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Size</th>
              <th className="px-3 py-2 font-medium">Vendor price</th>
              <th className="px-3 py-2 font-medium">Shown price (₦)</th>
              {discountOn && <th className="px-3 py-2 font-medium">Customers pay</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{r.label}</td>
                <td className="px-3 py-2">{naira(r.vendor)}</td>
                <td className="px-3 py-2">
                  {commission ? (
                    naira(r.shown)
                  ) : (
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={r.vendor / 100}
                      step="0.01"
                      aria-label={`Shown price for ${r.label}`}
                      className={`h-8 w-32 ${r.valid ? '' : 'border-destructive'}`}
                      value={overrides[r.label] ?? ''}
                      placeholder={Number.isFinite(r.shown) ? String(r.shown / 100) : ''}
                      onChange={(e) => onOverride(r.label, e.target.value)}
                    />
                  )}
                </td>
                {discountOn && (
                  <td className={`px-3 py-2 font-medium ${r.final < r.vendor ? 'text-destructive' : ''}`}>
                    {naira(r.final)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bad.map((r) => (
        <p key={r.label} className="text-sm text-destructive">
          {r.label}: the vendor must still be paid {naira(r.vendor)}. The biggest discount for this size is{' '}
          {naira(r.maxDiscount)}.
        </p>
      ))}
    </div>
  )
}
