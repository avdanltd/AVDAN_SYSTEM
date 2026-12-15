'use client'

import { ROUTES } from '@/config/routes'
import { useCategories } from '@/modules/categories/hooks/use-categories'
import type { Linkable } from '../types'

/** Where a banner goes: its own link, else the category it names, else all products. */
export function useBannerHref(): (item: Linkable) => string {
  const { data: categories } = useCategories()
  return (item) => {
    if (item.href) return item.href
    if (item.categoryName) {
      const wanted = item.categoryName.trim().toLowerCase()
      const match = categories?.find((c) => c.name.trim().toLowerCase() === wanted)
      if (match) return ROUTES.category(match.slug)
    }
    return ROUTES.products
  }
}
