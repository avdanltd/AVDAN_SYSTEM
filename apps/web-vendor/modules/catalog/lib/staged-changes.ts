import type { Product } from '../types'
import { koboToNairaText, nairaTextToKobo, parseWholeCount } from './money'
import { toCsv } from './csv'

/** A vendor's unsaved edit to one product. Strings are what was typed; an absent field is untouched. */
export interface StagedChange {
  price?: string
  stock?: string
  active?: boolean
}
export type Staged = Record<string, StagedChange>

export type OperationField = 'price' | 'stock' | 'active'
export interface Operation {
  /** `${productId}:${field}`: the unit of acknowledgement and of retry. */
  key: string
  productId: string
  field: OperationField
  /** price: kobo. stock: units. active: boolean. */
  value: number | boolean
}

export interface PlanProblem {
  productId: string
  field?: OperationField
  reason: string
}

export interface Plan {
  operations: Operation[]
  problems: PlanProblem[]
  /** Fields whose staged value equals what is already saved; nothing is sent for them. */
  unchangedFields: number
  /** Products whose price change sends an approved product back to review. */
  reapproval: string[]
  /** Products on a platform deal that lose it when repriced on commission. */
  dealsLost: string[]
}

/** Prices and stock of these live in their dedicated editor: the scalar fields do not apply. */
export function isVariantProduct(p: Product): boolean {
  return (
    (p.sizes?.length ?? 0) > 0 ||
    (p.colors?.length ?? 0) > 0 ||
    Object.keys(p.size_prices ?? {}).length > 0 ||
    Object.keys(p.size_stock ?? {}).length > 0 ||
    Object.keys(p.variant_stock ?? {}).length > 0
  )
}

export const onDeal = (p: Product): boolean =>
  p.compare_at_price_kobo != null && p.compare_at_price_kobo > p.price_kobo

export const PRICE_REASON = 'Enter a price of at least ₦1 with at most two decimals.'
export const STOCK_REASON = 'Enter a whole number of 0 or more.'

/**
 * Compares staged edits with the catalogue and returns exactly the writes to make. Matching is by
 * product ID. Unchanged fields are skipped; invalid ones become problems and block the batch.
 */
export function buildPlan(products: Product[], staged: Staged): Plan {
  const byId = new Map(products.map((p) => [p.id, p]))
  const plan: Plan = { operations: [], problems: [], unchangedFields: 0, reapproval: [], dealsLost: [] }
  for (const [id, change] of Object.entries(staged)) {
    const p = byId.get(id)
    if (!p) {
      plan.problems.push({ productId: id, reason: 'This product is no longer in your catalogue.' })
      continue
    }
    if (change.price !== undefined) {
      if (isVariantProduct(p)) {
        plan.problems.push({ productId: id, field: 'price', reason: 'Prices of products with sizes or colours are set in the product editor.' })
      } else {
        const kobo = nairaTextToKobo(change.price)
        if (kobo === null) plan.problems.push({ productId: id, field: 'price', reason: PRICE_REASON })
        else if (kobo === p.price_kobo) plan.unchangedFields += 1
        else {
          plan.operations.push({ key: `${id}:price`, productId: id, field: 'price', value: kobo })
          if (p.approval_status !== 'PENDING') plan.reapproval.push(id)
          if (onDeal(p) && p.pricing_model === 'COMMISSION') plan.dealsLost.push(id)
        }
      }
    }
    if (change.stock !== undefined) {
      if (isVariantProduct(p)) {
        plan.problems.push({ productId: id, field: 'stock', reason: 'Stock of products with sizes or colours is edited per option.' })
      } else {
        const n = parseWholeCount(change.stock)
        if (n === null) plan.problems.push({ productId: id, field: 'stock', reason: STOCK_REASON })
        else if (n === p.stock_qty) plan.unchangedFields += 1
        else plan.operations.push({ key: `${id}:stock`, productId: id, field: 'stock', value: n })
      }
    }
    if (change.active !== undefined) {
      if (change.active === p.available) plan.unchangedFields += 1
      else plan.operations.push({ key: `${id}:active`, productId: id, field: 'active', value: change.active })
    }
  }
  return plan
}

/** Drops staged fields that the saved catalogue now already matches (after a refetch), keeping everything else as a draft. */
export function pruneStaged(staged: Staged, doneKeys: Set<string>): Staged {
  const out: Staged = {}
  for (const [id, change] of Object.entries(staged)) {
    const next: StagedChange = {}
    if (change.price !== undefined && !doneKeys.has(`${id}:price`)) next.price = change.price
    if (change.stock !== undefined && !doneKeys.has(`${id}:stock`)) next.stock = change.stock
    if (change.active !== undefined && !doneKeys.has(`${id}:active`)) next.active = change.active
    if (Object.keys(next).length > 0) out[id] = next
  }
  return out
}

export const CSV_HEADER = ['id', 'price_naira', 'stock', 'active'] as const

/** Export rows for the chosen products. Variant products leave price and stock blank. */
export function exportCsv(products: Product[]): string {
  return toCsv([
    [...CSV_HEADER],
    ...products.map((p) => [
      p.id,
      isVariantProduct(p) ? '' : koboToNairaText(p.price_kobo),
      isVariantProduct(p) ? '' : String(p.stock_qty),
      p.available ? 'true' : 'false',
    ]),
  ])
}
