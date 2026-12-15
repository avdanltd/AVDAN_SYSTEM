import type { Category } from '../types'
import { categoryRank } from './category-art'

export interface CategoryNode {
  category: Category
  children: Category[]
}

/** Top-level categories, each with its sub-categories (one level, as the API enforces). */
export function nestCategories(categories: Category[] | undefined): CategoryNode[] {
  const all = categories ?? []
  const ids = new Set(all.map((c) => c.id))
  // A sub-category whose parent isn't in the list (e.g. deactivated) is shown as a top-level one.
  const byName = (a: Category, b: Category) => a.name.trim().localeCompare(b.name.trim())
  // Admin order first, then the design's order for the eight parents, then A to Z.
  const tops = all
    .filter((c) => !c.parent_id || !ids.has(c.parent_id))
    .sort((a, b) => a.sort_order - b.sort_order || categoryRank(a) - categoryRank(b) || byName(a, b))
  return tops.map((category) => ({
    category,
    children: all
      .filter((c) => c.parent_id === category.id)
      .sort((a, b) => a.sort_order - b.sort_order || byName(a, b)),
  }))
}

/** Flat list for a <select>: each category followed by its sub-categories, labelled "Fashion › Shoes". */
export function categoryOptions(categories: Category[]): { cat: Category; label: string }[] {
  return nestCategories(categories).flatMap(({ category, children }) => [
    { cat: category, label: category.name },
    ...children.map((cat) => ({ cat, label: `${category.name} › ${cat.name}` })),
  ])
}
