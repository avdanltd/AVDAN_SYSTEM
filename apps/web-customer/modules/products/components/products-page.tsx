'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

import { ROUTES } from '@/config/routes'
import { useProducts } from '../hooks/use-products'
import { useVendors } from '@/modules/vendors/hooks/use-vendors'
import { useCategories } from '@/modules/categories/hooks/use-categories'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ProductGrid } from './product-grid'
import { ProductFilters, type FilterState } from './product-filters'
import { ProductPagination } from './product-pagination'
import type { ProductsParams } from '../types'
import { nearParams } from '@/modules/location/components/location-filter'

const LIMIT = 12

const LISTS = {
  deals: { title: 'Today’s deals', sort: 'popular', deal: true },
  best: { title: 'Best sellers', sort: 'popular', deal: false },
  new: { title: 'New arrivals', sort: 'newest', deal: false },
} as const
type ListKey = keyof typeof LISTS

function listOf(searchParams: URLSearchParams): ListKey | undefined {
  const l = searchParams.get('list')
  return l && l in LISTS ? (l as ListKey) : undefined
}

function buildParams(searchParams: URLSearchParams): ProductsParams & { page: number } {
  const list = listOf(searchParams)
  const sort = (searchParams.get('sort') ?? (list ? LISTS[list].sort : 'popular')) as ProductsParams['sort']
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const categoryId = searchParams.get('category_id') ?? undefined
  const vendorId = searchParams.get('store') ?? undefined
  const minPrice = searchParams.get('min_price') ?? undefined
  const maxPrice = searchParams.get('max_price') ?? undefined
  const availableOnly = searchParams.get('available') === '1'
  const state = searchParams.get('state') ?? undefined
  const lga = searchParams.get('lga') ?? undefined
  const near = searchParams.get('near') ?? undefined

  return {
    // Customers who share their location get the closest vendors' products first.
    sort: near && sort === 'popular' ? 'nearest' : sort,
    state,
    lga,
    ...nearParams(near),
    page,
    limit: LIMIT,
    category_id: categoryId,
    vendor_id: vendorId,
    ...(list && LISTS[list].deal ? { deal: true } : {}),
    min_price_kobo: minPrice ? Math.round(Number(minPrice) * 100) : undefined,
    max_price_kobo: maxPrice ? Math.round(Number(maxPrice) * 100) : undefined,
    ...(availableOnly ? { available_only: true } : {}),
  }
}

export function ProductsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const params = buildParams(searchParams)
  const { data: categoriesData } = useCategories()
  // Categories resolve via a client-only fetch that can complete before hydration
  // finishes on a fast connection, which would make the server/client first-render
  // heading text diverge. Gate on `mounted` so it matches the server's "All Products".
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const categories = mounted ? categoriesData : undefined
  const { data, isLoading, error } = useProducts(params)
  const { data: vendorsData } = useVendors({ status: 'active' })
  const stores = mounted ? (vendorsData?.items ?? []).map((v) => ({ id: v.id, name: v.name })) : undefined

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1

  const filters: FilterState = {
    sort: searchParams.get('sort') ?? (listOf(searchParams) ? LISTS[listOf(searchParams) as ListKey].sort : 'popular'),
    list: listOf(searchParams) ? LISTS[listOf(searchParams) as ListKey].title : undefined,
    categoryId: searchParams.get('category_id') ?? undefined,
    vendorId: searchParams.get('store') ?? undefined,
    minPrice: searchParams.get('min_price') ?? '',
    maxPrice: searchParams.get('max_price') ?? '',
    availableOnly: searchParams.get('available') === '1',
  }

  const setParams = useCallback(
    (patch: Record<string, string | undefined>) => {
      const p = new URLSearchParams(searchParams.toString())
      for (const [k, v] of Object.entries(patch)) {
        if (v) p.set(k, v)
        else p.delete(k)
      }
      p.delete('page')
      router.push(`${ROUTES.products}?${p.toString()}`)
    },
    [searchParams, router],
  )

  function handleFilterChange(patch: Partial<FilterState>) {
    const update: Record<string, string | undefined> = {}
    if ('sort' in patch) {
      const list = listOf(searchParams)
      update.sort = patch.sort !== (list ? LISTS[list].sort : 'popular') ? patch.sort : undefined
    }
    if ('list' in patch) update.list = undefined
    if ('categoryId' in patch) update.category_id = patch.categoryId
    if ('vendorId' in patch) update.store = patch.vendorId
    if ('minPrice' in patch) update.min_price = patch.minPrice || undefined
    if ('maxPrice' in patch) update.max_price = patch.maxPrice || undefined
    if ('availableOnly' in patch) update.available = patch.availableOnly ? '1' : undefined
    setParams(update)
  }

  function handleReset() {
    router.push(ROUTES.products)
  }

  function handlePage(page: number) {
    const p = new URLSearchParams(searchParams.toString())
    p.set('page', String(page))
    router.push(`${ROUTES.products}?${p.toString()}`)
  }

  const selectedCategory = categories?.find((c) => c.id === filters.categoryId)

  const activeList = listOf(searchParams)
  const title = activeList ? LISTS[activeList].title : selectedCategory ? selectedCategory.name : 'All products'

  return (
    <div>
      <Crumbs
        items={[
          { label: 'Home', href: ROUTES.home },
          { label: 'Categories', href: ROUTES.categories },
          { label: title },
        ]}
      />
      <PageHead title={title} />

      <ProductFilters
        filters={filters}
        categories={categories}
        showCategoryFilter
        totalResults={data?.total}
        stores={stores}
        location={{
          state: searchParams.get('state') ?? undefined,
          lga: searchParams.get('lga') ?? undefined,
          near: searchParams.get('near') ?? undefined,
          onChange: (patch) => setParams(patch as Record<string, string | undefined>),
        }}
        onFilterChange={handleFilterChange}
        onReset={handleReset}
      />

      <ProductGrid
        products={data?.items}
        loading={isLoading}
        error={error}
        emptyTitle="No matches here"
        emptyDescription="Try removing a filter or choosing another category."
      />

      <ProductPagination
        page={params.page}
        totalPages={totalPages}
        onPageChange={handlePage}
        total={data?.total}
        pageSize={LIMIT}
      />
    </div>
  )
}
