import { hasOptions, optionsDraftFrom, optionsPayload, optionsTotal } from '@avdan/ui'
import type { OptionsDraft, OptionsKind } from '@avdan/ui'
import type { Category, Product } from '../types'
import type { CreateProductPayload, UpdateProductPayload } from '../services/catalog.service'
import { koboToNairaText, nairaTextToKobo, parseWholeCount } from './money'
import { childCategories, splitCategory } from './product-status'

export const MAX_IMAGES = 3
export const EDITOR_STEPS = ['Details', 'Options', 'Photos', 'Pricing', 'Review'] as const

export interface ProductDraft {
  name: string
  description: string
  parentId: string
  childId: string
  pricingModel: 'MARKUP' | 'COMMISSION'
  /** Naira as typed. */
  price: string
  /** Units as typed. */
  stock: string
  available: boolean
  imageUrls: string[]
  options: OptionsDraft
}

export function emptyDraft(): ProductDraft {
  return {
    name: '',
    description: '',
    parentId: '',
    childId: '',
    pricingModel: 'MARKUP',
    price: '',
    stock: '',
    available: true,
    imageUrls: [],
    options: { colors: [], rows: {} },
  }
}

export function draftFromProduct(product: Product, categories: Category[]): ProductDraft {
  const { parentId, childId } = splitCategory(categories, product.category_id)
  return {
    name: product.name,
    description: product.description ?? '',
    parentId,
    childId,
    pricingModel: product.pricing_model ?? 'MARKUP',
    price: koboToNairaText(product.price_kobo),
    stock: String(product.stock_qty),
    available: product.available,
    imageUrls: [...(product.image_urls ?? [])],
    options: optionsDraftFrom(product),
  }
}

export const isDirty = (a: ProductDraft, b: ProductDraft) => JSON.stringify(a) !== JSON.stringify(b)

export const categoryIdOf = (d: ProductDraft) => d.childId || d.parentId

/** Footwear and clothing categories list sizes; everything else lists units (kg, litres…). */
export function optionsKind(categories: Category[], d: ProductDraft): OptionsKind {
  return categories.find((c) => c.id === categoryIdOf(d))?.size_type ?? categories.find((c) => c.id === d.parentId)?.size_type ?? 'unit'
}

export interface DraftErrors {
  name?: string
  category?: string
  subcategory?: string
  options?: string
  price?: string
  stock?: string
  images?: string
}

/** Where each error lives, so Continue and Submit can jump to the first one. */
export const ERROR_STEP: Record<keyof DraftErrors, number> = { name: 0, category: 0, subcategory: 0, options: 1, images: 2, price: 3, stock: 3 }

export function derived(d: ProductDraft) {
  const counted = hasOptions(d.options)
  const sizePrices = Object.entries(d.options.rows).filter(([k]) => k !== '').flatMap(([, r]) => (r.price && r.price > 0 ? [r.price] : []))
  const pricedBySize = Object.keys(d.options.rows).some((k) => k !== '')
  return { counted, pricedBySize, lowestSizeNaira: sizePrices.length > 0 ? Math.min(...sizePrices) : null, stockTotal: optionsTotal(d.options) }
}

export function validateDraft(d: ProductDraft, categories: Category[]): DraftErrors {
  const errors: DraftErrors = {}
  if (d.name.trim().length < 2) errors.name = 'Enter at least two characters.'
  if (!d.parentId) errors.category = 'Choose a category.'
  else if (childCategories(categories, d.parentId).length > 0 && !d.childId) errors.subcategory = 'Choose a subcategory so customers can find it.'
  if (d.imageUrls.length > MAX_IMAGES) errors.images = `Use at most ${MAX_IMAGES} photos.`
  const { counted, pricedBySize } = derived(d)
  const payload = optionsPayload(d.options)
  if (payload.error) errors.options = payload.error
  if (!pricedBySize && nairaTextToKobo(d.price) === null) errors.price = 'Enter a price of at least ₦1, with at most two decimals.'
  if (!counted && parseWholeCount(d.stock) === null) errors.stock = 'Enter a whole number of 0 or more.'
  return errors
}

export const firstErrorStep = (e: DraftErrors) =>
  Math.min(...(Object.keys(e) as (keyof DraftErrors)[]).map((k) => ERROR_STEP[k]), 99)

/** The product's own price (kobo) after this draft: the lowest size price, or the typed price. */
export function draftPriceKobo(d: ProductDraft): number | null {
  const p = optionsPayload(d.options)
  if (!p.error && p.size_prices) return Math.min(...Object.values(p.size_prices))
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
    description: d.description.trim() || undefined,
    price_kobo: price,
    stock_qty: stock,
    // Availability is not part of the create contract; the editor sets it afterwards when off.
    available: d.available,
    category_id: categoryIdOf(d),
    image_urls: d.imageUrls,
    pricing_model: d.pricingModel,
    ...(o.colors ? { colors: o.colors } : {}),
    ...(o.variant_stock ? { variant_stock: o.variant_stock } : {}),
    ...(o.size_stock ? { size_stock: o.size_stock } : {}),
    ...(o.size_prices ? { size_prices: o.size_prices } : {}),
  }
}

/** Only what changed, so stock-only or category-only edits never touch review fields. Null when invalid. */
export function buildUpdatePayload(d: ProductDraft, p: Product): UpdateProductPayload | null {
  const o = optionsPayload(d.options)
  const price = draftPriceKobo(d)
  if (o.error || price === null) return null
  const out: UpdateProductPayload = {}
  if (d.name.trim() !== p.name) out.name = d.name.trim()
  if (d.description.trim() !== (p.description ?? '')) out.description = d.description.trim()
  if (!sameList(d.imageUrls, p.image_urls ?? [])) out.image_urls = d.imageUrls
  if (categoryIdOf(d) !== p.category_id) out.category_id = categoryIdOf(d)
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
  const pricedBySize = Object.keys(sizePrices).length > 0
  if (!pricedBySize && price !== p.price_kobo) out.price_kobo = price
  if (!hasOptions(d.options)) {
    const stock = parseWholeCount(d.stock)
    if (stock !== null && stock !== p.stock_qty) out.stock_qty = stock
  }
  return out
}

export const availabilityChanged = (d: ProductDraft, p: Product | undefined) => (p ? d.available !== p.available : !d.available)
