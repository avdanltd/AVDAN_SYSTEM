'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

import { ROUTES } from '@/config/routes'
import { useCategories } from '../hooks/use-categories'
import { useProducts } from '@/modules/products/hooks/use-products'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { Chip } from '@/components/common/chip'
import { ProductGrid } from '@/modules/products/components/product-grid'
import { ProductFilters, type FilterState } from '@/modules/products/components/product-filters'
import { ProductPagination } from '@/modules/products/components/product-pagination'
import type { ProductsParams } from '@/modules/products/types'

interface CategoryProductsPageProps {
  slug: string
}

const LIMIT = 12

export function CategoryProductsPage({ slug }: CategoryProductsPageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: categoriesData } = useCategories()
  // Categories resolve via a client-only fetch that can complete before hydration
  // finishes on a fast connection, which would make the server (always "not found
  // yet") and client first-render diverge structurally. Gate on `mounted` so the
  // first client render matches the server's fallback state.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const categories = mounted ? categoriesData : undefined
  const category = categories?.find((c) => c.slug === slug)
  const parent = category?.parent_id ? categories?.find((c) => c.id === category.parent_id) : undefined

  const sort = (searchParams.get('sort') ?? 'popular') as ProductsParams['sort']
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const minPrice = searchParams.get('min_price') ?? undefined
  const maxPrice = searchParams.get('max_price') ?? undefined
  const availableOnly = searchParams.get('available') === '1'

  const { data, isLoading, error } = useProducts({
    category_id: category?.id,
    sort,
    page,
    limit: LIMIT,
    min_price_kobo: minPrice ? Math.round(Number(minPrice) * 100) : undefined,
    max_price_kobo: maxPrice ? Math.round(Number(maxPrice) * 100) : undefined,
    ...(availableOnly ? { available_only: true } : {}),
  })

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1
  const basePath = ROUTES.category(slug)

  const filters: FilterState = {
    sort: sort ?? 'popular',
    minPrice: searchParams.get('min_price') ?? '',
    maxPrice: searchParams.get('max_price') ?? '',
    availableOnly,
  }

  const setParams = useCallback(
    (patch: Record<string, string | undefined>) => {
      const p = new URLSearchParams(searchParams.toString())
      for (const [k, v] of Object.entries(patch)) {
        if (v) p.set(k, v)
        else p.delete(k)
      }
      p.delete('page')
      router.push(`${basePath}?${p.toString()}`)
    },
    [searchParams, router, basePath],
  )

  function handleFilterChange(patch: Partial<FilterState>) {
    const update: Record<string, string | undefined> = {}
    if ('sort' in patch) update.sort = patch.sort !== 'popular' ? patch.sort : undefined
    if ('minPrice' in patch) update.min_price = patch.minPrice || undefined
    if ('maxPrice' in patch) update.max_price = patch.maxPrice || undefined
    if ('availableOnly' in patch) update.available = patch.availableOnly ? '1' : undefined
    setParams(update)
  }

  function handleReset() { router.push(basePath) }

  function handlePage(p: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', String(p))
    router.push(`${basePath}?${params.toString()}`)
  }

  // On a sub-category the chips show its siblings, so shoppers can move sideways without going back up.
  const chipParent = parent ?? category
  const chipItems = chipParent ? (categories ?? []).filter((c) => c.parent_id === chipParent.id) : []

  return (
    <div>
      <Crumbs
        items={[
          { label: 'Home', href: ROUTES.home },
          { label: 'Categories', href: ROUTES.categories },
          ...(parent ? [{ label: parent.name, href: ROUTES.category(parent.slug) }] : []),
          { label: category?.name ?? slug },
        ]}
      />
      <PageHead title={category?.name ?? slug} intro={category?.description ?? undefined} />

      {chipParent && chipItems.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-2" aria-label="Sub-categories">
          <Chip href={ROUTES.category(chipParent.slug)} pressed={!parent}>
            All
          </Chip>
          {chipItems.map((sub) => (
            <Chip key={sub.id} href={ROUTES.category(sub.slug)} pressed={sub.id === category?.id}>
              {sub.name.trim()}
            </Chip>
          ))}
        </div>
      )}

      <ProductFilters
        filters={filters}
        totalResults={data?.total}
        onFilterChange={handleFilterChange}
        onReset={handleReset}
      />

      <ProductGrid
        products={data?.items}
        loading={isLoading || (!category && !!categories)}
        error={error}
        emptyTitle="No matches here"
        emptyDescription="Try removing a filter or choosing another category."
      />

      <ProductPagination page={page} totalPages={totalPages} onPageChange={handlePage} total={data?.total} pageSize={LIMIT} />
    </div>
  )
}
