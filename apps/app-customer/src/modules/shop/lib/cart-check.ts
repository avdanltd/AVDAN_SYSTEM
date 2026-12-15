import { unitsLeft } from '@avdan/mobile'

import type { VendorGroup } from '../store/cart.store'
import type { CartLine, Product } from '../types'

/** What the latest product data says about one cart line. */
export interface LineCheck {
  /** Units the store can supply now, when known. */
  available: number | null
  closed: boolean
  gone: boolean
  freshPriceKobo: number | null
}

/** Compare a cart line with a fresh copy of its product (null until that has loaded). */
export function checkLine(line: CartLine, fresh: Map<string, Product> | null): LineCheck {
  if (!fresh) return { available: null, closed: false, gone: false, freshPriceKobo: null }
  const p = fresh.get(line.productId)
  if (!p) return { available: 0, closed: false, gone: true, freshPriceKobo: null }
  const stock = !p.available ? 0 : (unitsLeft(p, line.size ?? null, line.color ?? null) ?? p.stock_qty)
  const price = (line.size ? p.size_prices?.[line.size]?.price_kobo : undefined) ?? p.price_kobo
  return { available: stock, closed: p.vendor_is_open === false, gone: false, freshPriceKobo: price }
}

/** Reasons the basket cannot be paid for yet (closed store, sold out, too many), in plain words. */
export function cartProblems(groups: VendorGroup[], fresh: Map<string, Product> | null): string[] {
  const out: string[] = []
  for (const g of groups) {
    const checks = g.lines.map((l) => checkLine(l, fresh))
    if (checks.some((c) => c.closed)) out.push(`${g.vendorName} is closed. Remove its items to continue.`)
    checks.forEach((c, i) => {
      if (c.closed) return
      const l = g.lines[i]
      if (c.gone) out.push(`${l.name} is no longer available.`)
      else if (c.available !== null && l.quantity > c.available) {
        out.push(c.available === 0 ? `${l.name} is sold out.` : `Only ${c.available} of ${l.name} available. Reduce the quantity.`)
      }
    })
  }
  return out
}
