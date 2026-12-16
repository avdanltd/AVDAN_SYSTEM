import { hasOptions, optionsDraftFrom, optionsPayload, optionsTotal, type OptionsDraft, type OptionsKind } from '@avdan/mobile'

import type { CreateProductPayload } from '../services/vendor.service'
import type { Category, Product } from '../types'
import { koboToNairaText, nairaTextToKobo, parseWholeCount, PRICE_REASON, STOCK_REASON } from './money'
import { onPlatformDeal } from './product-status'

/** Photos allowed on a new or changed listing. Existing listings with 4-5 keep what they have. */
export const MAX_IMAGES = 3
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024

export const STEPS = ['Details', 'Pricing', 'Stock & variants', 'Photos', 'Review'] as const

export interface ProductDraft {
  name: string
  description: string
  categoryId: string
  pricingModel: 'MARKUP' | 'COMMISSION'
  /** Naira as typed. */
  price: string
  /** Units as typed. */
  stock: string
  imageUrls: string[]
  options: OptionsDraft
}

export function emptyDraft(): ProductDraft {
  return {
    name: '',
    description: '',
    categoryId: '',
    pricingModel: 'MARKUP',
    price: '',
    stock: '0',
    imageUrls: [],
    options: { colors: [], rows: {} },
  }
}

export function draftFromProduct(p: Product): ProductDraft {
  return {
    name: p.name,
    description: p.description ?? '',
    categoryId: p.category_id ?? '',
    pricingModel: p.pricing_model ?? 'MARKUP',
    price: koboToNairaText(p.price_kobo),
    stock: String(p.stock_qty),
    imageUrls: [...(p.image_urls ?? [])],
    options: optionsDraftFrom(p),
  }
}

export const isDirty = (a: ProductDraft, b: ProductDraft) => JSON.stringify(a) !== JSON.stringify(b)

/** Footwear and clothing categories list sizes; everything else lists units (kg, litres...). */
export function optionsKind(categories: Category[], categoryId: string): OptionsKind {
  return categories.find((c) => c.id === categoryId)?.size_type ?? 'unit'
}

export interface DraftErrors {
  name?: string
  category?: string
  price?: string
  stock?: string
  options?: string
}

/** Which step (0-based) each error lives on, so Continue and Save can jump to the first one. */
export const ERROR_STEP: Record<keyof DraftErrors, number> = { name: 0, category: 0, price: 1, stock: 2, options: 2 }

export function derived(d: ProductDraft) {
  const counted = hasOptions(d.options)
  const labelled = Object.entries(d.options.rows).filter(([k]) => k !== '')
  const sizePrices = labelled.flatMap(([, r]) => (r.price !== null && r.price > 0 ? [r.price] : []))
  return {
    counted,
    pricedBySize: labelled.length > 0,
    lowestSizeNaira: sizePrices.length > 0 ? Math.min(...sizePrices) : null,
    stockTotal: optionsTotal(d.options),
  }
}

/** Two decimals at most, as kobo can only hold. */
const exactNaira = (n: number) => Math.abs(Math.round(n * 100) / 100 - n) < 1e-9

export function validateDraft(d: ProductDraft): DraftErrors {
  const errors: DraftErrors = {}
  if (d.name.trim().length < 2) errors.name = 'Enter at least two characters.'
  else if (d.name.trim().length > 255) errors.name = 'Name is too long.'
  if (!d.categoryId) errors.category = 'Choose a category.'
  const { counted, pricedBySize } = derived(d)
  const o = optionsPayload(d.options)
  if (o.error) errors.options = o.error
  else if (Object.values(d.options.rows).some((r) => r.price !== null && !exactNaira(r.price))) {
    errors.options = 'Size prices can have at most two decimals.'
  }
  if (!pricedBySize && nairaTextToKobo(d.price) === null) errors.price = PRICE_REASON
  if (!counted && parseWholeCount(d.stock) === null) errors.stock = STOCK_REASON
  if (d.description.trim().length > 2000) errors.name = errors.name ?? 'Description is too long (2000 characters at most).'
  return errors
}

export const firstErrorStep = (e: DraftErrors): number =>
  Math.min(...(Object.keys(e) as (keyof DraftErrors)[]).map((k) => ERROR_STEP[k]), 99)

/** The product's own price (kobo) after this draft: the lowest size price, or the typed price. */
export function draftPriceKobo(d: ProductDraft): number | null {
  const o = optionsPayload(d.options)
  if (!o.error && o.size_prices) return Math.min(...Object.values(o.size_prices))
  return nairaTextToKobo(d.price)
}

const sameMap = (a: Record<string, number>, b: Record<string, number>) => {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k])
}
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function buildCreatePayload(d: ProductDraft): CreateProductPayload | null {
  const o = optionsPayload(d.options)
  const price = draftPriceKobo(d)
  if (o.error || price === null) return null
  const { counted, stockTotal } = derived(d)
  const stock = counted ? stockTotal : parseWholeCount(d.stock)
  if (stock === null) return null
  return {
    name: d.name.trim(),
    description: d.description.trim() || null,
    price_kobo: price,
    stock_qty: stock,
    image_urls: d.imageUrls,
    pricing_model: d.pricingModel,
    category_id: d.categoryId,
    // Taking every option off sends empty values, which clears them.
    colors: o.colors ?? [],
    variant_stock: o.variant_stock ?? {},
    size_stock: o.size_stock ?? {},
    size_prices: o.size_prices ?? {},
  }
}

/** Only what changed, so a stock-only edit never touches a field that needs re-approval. */
export function buildUpdatePayload(d: ProductDraft, p: Product): Partial<CreateProductPayload> | null {
  const o = optionsPayload(d.options)
  const price = draftPriceKobo(d)
  if (o.error || price === null) return null
  const out: Partial<CreateProductPayload> = {}
  if (d.name.trim() !== p.name) out.name = d.name.trim()
  if (d.description.trim() !== (p.description ?? '')) out.description = d.description.trim() || null
  if (!sameList(d.imageUrls, p.image_urls ?? [])) out.image_urls = d.imageUrls
  if (d.categoryId !== (p.category_id ?? '')) out.category_id = d.categoryId
  if (d.pricingModel !== (p.pricing_model ?? 'MARKUP')) out.pricing_model = d.pricingModel

  const colors = o.colors ?? []
  const variant = o.variant_stock ?? {}
  const sizeStock = o.size_stock ?? {}
  const sizePrices = o.size_prices ?? {}
  const optionsSame =
    sameList(colors, p.colors ?? []) &&
    sameMap(variant, p.variant_stock ?? {}) &&
    (colors.length > 0 || sameMap(sizeStock, p.size_stock ?? {})) &&
    sameMap(sizePrices, p.size_prices ?? {})
  if (!optionsSame) {
    // Sent together, and empty when everything was taken off: that clears them on the server.
    out.colors = colors
    out.variant_stock = variant
    out.size_stock = sizeStock
    out.size_prices = sizePrices
  }
  if (Object.keys(sizePrices).length === 0 && price !== p.price_kobo) out.price_kobo = price
  if (!hasOptions(d.options)) {
    const stock = parseWholeCount(d.stock)
    if (stock !== null && stock !== p.stock_qty) out.stock_qty = stock
  }
  return out
}

export interface ReviewImpact {
  /** Saving puts the product (back) in front of AVDAN and hides it from customers meanwhile. */
  needsReview: boolean
  /** Plain-language reasons shown before saving. */
  reasons: string[]
  /** The product is on a platform deal that repricing under commission would remove. */
  losesDeal: boolean
}

/**
 * Mirrors the rule in apps/api services/vendor/service.py update_product: a changed name,
 * description, photo list or price sends an approved product back to PENDING; any save of a
 * rejected product resubmits it. Stock, category and availability never do. The server stays the
 * authority; this exists so the vendor is warned first.
 */
export function reviewImpact(product: Product | undefined, d: ProductDraft): ReviewImpact {
  if (!product) {
    return { needsReview: true, reasons: ['New products are reviewed by AVDAN before customers see them.'], losesDeal: false }
  }
  const o = optionsPayload(d.options)
  const price = draftPriceKobo(d)
  const changed: string[] = []
  if (product.name !== d.name.trim()) changed.push('the name')
  if ((product.description ?? '') !== d.description.trim()) changed.push('the description')
  if (!sameList(product.image_urls ?? [], d.imageUrls)) changed.push('the photos')
  const priceChanged =
    (product.pricing_model ?? 'MARKUP') !== d.pricingModel ||
    (price !== null && product.price_kobo !== price) ||
    (!o.error && !sameMap(product.size_prices ?? {}, o.size_prices ?? {}))
  if (priceChanged) changed.push('the price')
  const resubmit = product.approval_status === 'REJECTED'
  const reasons: string[] = []
  if (resubmit) reasons.push('This product was rejected. Saving it sends it to AVDAN again.')
  if (changed.length > 0) {
    const list = changed.length > 1 ? `${changed.slice(0, -1).join(', ')} and ${changed[changed.length - 1]}` : changed[0]
    reasons.push(`You changed ${list}. AVDAN has to approve it again.`)
  }
  return {
    needsReview: changed.length > 0 || resubmit,
    reasons,
    losesDeal: onPlatformDeal(product) && d.pricingModel === 'COMMISSION' && priceChanged,
  }
}
