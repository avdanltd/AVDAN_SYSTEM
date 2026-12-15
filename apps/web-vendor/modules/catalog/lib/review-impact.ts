import type { Product } from '../types'
import { onDeal } from './staged-changes'

export interface ReviewImpact {
  /** True when saving puts the product (back) in front of AVDAN and hides it from customers meanwhile. */
  needsReview: boolean
  /** Plain-language reasons shown before saving. */
  reasons: string[]
  /** A platform deal on this product would be removed by repricing. */
  losesDeal: boolean
  /** The product is currently live for customers (approved and switched on). */
  wasLive: boolean
}

/** What the server will compare. Prices are kobo; undefined means "not being changed". */
export interface ProposedChange {
  name: string
  description: string
  image_urls: string[]
  pricing_model: 'MARKUP' | 'COMMISSION'
  /** The product's own price after the edit (lowest size price when priced per size). */
  price_kobo: number
  size_prices: Record<string, number>
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])
const sameMap = (a: Record<string, number>, b: Record<string, number>) => {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k])
}

/**
 * Mirrors the rule in apps/api services/vendor/service.py update_product: a changed name,
 * description, photo list or price sends an approved product back to PENDING; any save of a
 * rejected product resubmits it. Stock, category and availability never do. The server stays the
 * authority; this exists so the vendor is warned first.
 */
export function reviewImpact(product: Product | undefined, next: ProposedChange): ReviewImpact {
  if (!product) {
    return { needsReview: true, reasons: ['New products are reviewed by AVDAN before customers see them.'], losesDeal: false, wasLive: false }
  }
  const reasons: string[] = []
  if (product.name !== next.name) reasons.push('the name')
  if ((product.description ?? '') !== next.description) reasons.push('the description')
  if (!sameList(product.image_urls ?? [], next.image_urls)) reasons.push('the photos')
  const modelNow = product.pricing_model ?? 'MARKUP'
  const priceChanged =
    modelNow !== next.pricing_model ||
    product.price_kobo !== next.price_kobo ||
    !sameMap(product.size_prices ?? {}, next.size_prices)
  if (priceChanged) reasons.push('the price')
  const resubmit = product.approval_status === 'REJECTED'
  const wasLive = product.approval_status !== 'PENDING' && product.approval_status !== 'REJECTED' && product.available
  const needsReview = reasons.length > 0 || resubmit
  const losesDeal = onDeal(product) && next.pricing_model === 'COMMISSION' && priceChanged
  const list =
    reasons.length === 0
      ? []
      : [`You changed ${reasons.length > 1 ? `${reasons.slice(0, -1).join(', ')} and ${reasons[reasons.length - 1]}` : reasons[0]}. AVDAN has to approve it again.`]
  if (resubmit) list.unshift('This product was rejected. Saving it sends it to AVDAN again.')
  return { needsReview, reasons: list, losesDeal, wasLive }
}
