import type { Product } from '../types'
import { CSV_HEADER, isVariantProduct, PRICE_REASON, STOCK_REASON, type Staged } from './staged-changes'
import { CSV_MAX_BYTES, CSV_MAX_ROWS, parseCsv } from './csv'
import { nairaTextToKobo, parseWholeCount } from './money'

export interface ImportError {
  /** 1-based line in the file (the header is line 1); 0 for file-level errors. */
  row: number
  field: string
  reason: string
}

export interface ImportResult {
  staged: Staged
  errors: ImportError[]
  /** Rows that were valid but changed nothing. */
  unchangedRows: number
  /** Valid rows that change at least one field. */
  changedRows: number
}

/**
 * Validates an uploaded catalogue CSV against the current catalogue. Nothing is staged unless the
 * file is clean: the caller disables "load" while `errors` is non-empty.
 */
export function validateImport(text: string, products: Product[]): ImportResult {
  const result: ImportResult = { staged: {}, errors: [], unchangedRows: 0, changedRows: 0 }
  const fail = (row: number, field: string, reason: string) => result.errors.push({ row, field, reason })
  if (text.length > CSV_MAX_BYTES) {
    fail(0, 'file', 'This file is too large. Export the catalogue again and import in smaller parts.')
    return result
  }
  const { rows, malformed } = parseCsv(text)
  if (malformed) fail(0, 'file', 'The file has an unclosed or misplaced quote. Re-export it or fix the quoting.')
  const header = (rows[0] ?? []).map((h) => h.trim().toLowerCase())
  if (header.join(',') !== CSV_HEADER.join(',')) {
    fail(1, 'header', `The first row must be exactly ${CSV_HEADER.join(',')}.`)
    return result
  }
  const body = rows.slice(1).filter((r) => !(r.length === 1 && r[0]!.trim() === ''))
  if (body.length === 0) fail(0, 'file', 'The file has no product rows.')
  if (body.length > CSV_MAX_ROWS) {
    fail(0, 'file', `At most ${CSV_MAX_ROWS} rows can be imported at once.`)
    return result
  }
  const byId = new Map(products.map((p) => [p.id, p]))
  const seen = new Set<string>()
  body.forEach((cells, index) => {
    const line = index + 2
    const errorsBefore = result.errors.length
    if (cells.length !== CSV_HEADER.length) {
      fail(line, 'row', `Expected ${CSV_HEADER.length} columns but found ${cells.length}.`)
      return
    }
    const [idRaw = '', priceRaw = '', stockRaw = '', activeRaw = ''] = cells
    const id = idRaw.trim()
    const product = byId.get(id)
    if (!id) fail(line, 'id', 'The product ID is required.')
    else if (seen.has(id)) fail(line, 'id', 'This product ID appears more than once.')
    else if (!product) fail(line, 'id', 'No product with this ID in your catalogue.')
    seen.add(id)
    const price = priceRaw.trim()
    const stock = stockRaw.trim()
    const active = activeRaw.trim().toLowerCase()
    if (product && isVariantProduct(product) && (price !== '' || stock !== '')) {
      fail(line, price !== '' ? 'price_naira' : 'stock', 'This product has sizes or colours. Leave price and stock blank and use its editor.')
    } else {
      if (price !== '' && nairaTextToKobo(price) === null) fail(line, 'price_naira', PRICE_REASON)
      if (stock !== '' && parseWholeCount(stock) === null) fail(line, 'stock', STOCK_REASON)
    }
    if (active !== 'true' && active !== 'false') fail(line, 'active', 'Use true or false.')
    if (result.errors.length > errorsBefore || !product) return

    const change: Staged[string] = {}
    if (price !== '' && nairaTextToKobo(price) !== product.price_kobo) change.price = price
    if (stock !== '' && parseWholeCount(stock) !== product.stock_qty) change.stock = stock
    if ((active === 'true') !== product.available) change.active = active === 'true'
    if (Object.keys(change).length === 0) result.unchangedRows += 1
    else {
      result.staged[id] = change
      result.changedRows += 1
    }
  })
  if (result.errors.length > 0) result.staged = {}
  return result
}
