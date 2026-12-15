import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'

import { unitsLeft } from '@avdan/mobile'

import type { CartLine, Product } from '../types'

const STORAGE_KEY = 'avdan_cart'

interface CartState {
  lines: CartLine[]
  hydrated: boolean
  add: (product: Product, quantity?: number, size?: string | null, color?: string | null) => void
  setQuantity: (key: string, quantity: number) => void
  remove: (key: string) => void
  clearVendor: (vendorId: string) => void
  clear: () => void
  hydrate: () => Promise<void>
}

/** Identifies a cart line: the product, with its size and colour when it has them. */
export function lineKey(line: Pick<CartLine, 'productId' | 'size' | 'color'>): string {
  return [line.productId, line.size, line.color].filter(Boolean).join('|')
}

/** How many of this line the vendor can supply. Without per-size stock, a product's sizes share it. */
export function roomFor(lines: CartLine[], line: CartLine): number {
  if (line.perSize) return line.stockQty
  const others = lines
    .filter((l) => l.productId === line.productId && lineKey(l) !== lineKey(line))
    .reduce((sum, l) => sum + l.quantity, 0)
  return Math.max(line.stockQty - others, 0)
}

function persist(lines: CartLine[]) {
  // Best-effort: a cart that fails to save is a minor annoyance, not worth surfacing an error.
  SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(lines)).catch(() => {})
}

export const useCartStore = create<CartState>((set, get) => ({
  lines: [],
  hydrated: false,

  add: (product, quantity = 1, size = null, color = null) => {
    const lines = [...get().lines]
    const key = lineKey({ productId: product.id, size, color })
    const sizeStock = unitsLeft(product, size, color)
    const i = lines.findIndex((l) => lineKey(l) === key)
    const line: CartLine = {
      ...(i >= 0 ? lines[i] : { quantity: 0 }),
      productId: product.id,
      name: product.name,
      priceKobo: (size ? product.size_prices?.[size]?.price_kobo : undefined) ?? product.price_kobo,
      imageUrl: product.image_urls?.[0] ?? null,
      stockQty: sizeStock ?? product.stock_qty,
      perSize: sizeStock !== undefined,
      vendorId: product.vendor_id,
      vendorName: product.vendor_name,
      size,
      color,
    }
    // Never let the cart exceed what the vendor actually has; the server rejects it anyway
    // and failing at checkout is a worse place to find out.
    line.quantity = Math.min(line.quantity + quantity, roomFor(lines, line))
    if (line.quantity <= 0) return
    if (i >= 0) lines[i] = line
    else lines.push(line)
    set({ lines })
    persist(lines)
  },

  setQuantity: (key, quantity) => {
    let lines = [...get().lines]
    if (quantity <= 0) {
      lines = lines.filter((l) => lineKey(l) !== key)
    } else {
      const i = lines.findIndex((l) => lineKey(l) === key)
      if (i >= 0) lines[i] = { ...lines[i], quantity: Math.min(quantity, roomFor(lines, lines[i])) }
    }
    set({ lines })
    persist(lines)
  },

  remove: (key) => {
    const lines = get().lines.filter((l) => lineKey(l) !== key)
    set({ lines })
    persist(lines)
  },

  clearVendor: (vendorId) => {
    const lines = get().lines.filter((l) => l.vendorId !== vendorId)
    set({ lines })
    persist(lines)
  },

  clear: () => {
    set({ lines: [] })
    persist([])
  },

  hydrate: async () => {
    try {
      const raw = await SecureStore.getItemAsync(STORAGE_KEY)
      if (raw) set({ lines: JSON.parse(raw) as CartLine[] })
    } catch {
      // Corrupt or unreadable cart — start empty rather than crash on launch.
    } finally {
      set({ hydrated: true })
    }
  },
}))

/* ── Derived helpers ──────────────────────────────────────────────────────── */

export interface VendorGroup {
  vendorId: string
  vendorName: string
  lines: CartLine[]
  subtotalKobo: number
}

/**
 * Group the cart by vendor.
 *
 * `POST /orders` takes a single `vendor_id`, so a basket spanning three vendors is genuinely
 * three orders — each with its own payment, its own rider and its own escrow. The UI shows that
 * split honestly rather than pretending one checkout exists and failing at the API.
 */
export function groupByVendor(lines: CartLine[]): VendorGroup[] {
  const map = new Map<string, VendorGroup>()
  for (const line of lines) {
    const g = map.get(line.vendorId) ?? {
      vendorId: line.vendorId,
      vendorName: line.vendorName,
      lines: [],
      subtotalKobo: 0,
    }
    g.lines.push(line)
    g.subtotalKobo += line.priceKobo * line.quantity
    map.set(line.vendorId, g)
  }
  return [...map.values()]
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((n, l) => n + l.quantity, 0)
}

export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((n, l) => n + l.priceKobo * l.quantity, 0)
}
