import type { Category } from '../types'

/** Bundled illustrations for the eight top-level categories (Handoff 03, Artwork/categories). */
const BUNDLED: Record<string, { src: string; tint: string }> = {
  electronics: { src: '/categories/electronics.webp', tint: '#e9f0fc' },
  fashion: { src: '/categories/fashion.webp', tint: '#f9ecdf' },
  'food & groceries': { src: '/categories/groceries.webp', tint: '#e8f3df' },
  'beauty & cosmetics': { src: '/categories/beauty.webp', tint: '#fce7ed' },
  'home appliances': { src: '/categories/appliances.webp', tint: '#e9eff5' },
  furniture: { src: '/categories/furniture.webp', tint: '#eeeedf' },
  'academic materials': { src: '/categories/academic.webp', tint: '#eaeaff' },
  'office items': { src: '/categories/office.webp', tint: '#fff2d9' },
}

/** The picture for a category: the admin's upload first, else our bundled art, else null (icon fallback). */
export function categoryArt(category: Pick<Category, 'name' | 'image_url'>): { src: string; tint: string } | null {
  const bundled = BUNDLED[category.name.trim().toLowerCase()]
  if (category.image_url) return { src: category.image_url, tint: bundled?.tint ?? '#edf3ff' }
  return bundled ?? null
}

const DESIGN_ORDER = Object.keys(BUNDLED)

/** Position in the design's category order; categories outside it sort after. */
export function categoryRank(category: Pick<Category, 'name'>): number {
  const i = DESIGN_ORDER.indexOf(category.name.trim().toLowerCase())
  return i === -1 ? DESIGN_ORDER.length : i
}

/** Soft tints used behind store banners, so a store with no category art still gets a design-true tone. */
export const STORE_TONES = Object.values(BUNDLED).map((b) => b.tint)
