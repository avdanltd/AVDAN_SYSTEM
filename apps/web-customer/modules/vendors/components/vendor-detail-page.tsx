'use client'

import { useCallback } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronRight, Star } from 'lucide-react'
import { formatVendorLocation } from '@avdan/types'

import { EmptyState, Skeleton } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { Crumbs } from '@/components/common/page-head'
import { useVendor } from '../hooks/use-vendor'
import { useProducts } from '@/modules/products/hooks/use-products'
import { ProductGrid } from '@/modules/products/components/product-grid'
import { ProductFilters, type FilterState } from '@/modules/products/components/product-filters'
import { ProductPagination } from '@/modules/products/components/product-pagination'
import type { ProductsParams } from '@/modules/products/types'
import { FollowButton } from './follow-button'
import { StoreHero } from './store-hero'

const LIMIT = 12

function VendorProducts({ vendorId, path }: { vendorId: string; path: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const sort = (searchParams.get('sort') ?? 'popular') as ProductsParams['sort']
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const minPrice = searchParams.get('min_price') ?? ''
  const maxPrice = searchParams.get('max_price') ?? ''
  const availableOnly = searchParams.get('available') === '1'

  const { data, isLoading, error } = useProducts({
    vendor_id: vendorId,
    sort,
    page,
    limit: LIMIT,
    min_price_kobo: minPrice ? Math.round(Number(minPrice) * 100) : undefined,
    max_price_kobo: maxPrice ? Math.round(Number(maxPrice) * 100) : undefined,
    ...(availableOnly ? { available_only: true } : {}),
  })
  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1

  const filters: FilterState = { sort: sort ?? 'popular', minPrice, maxPrice, availableOnly }

  const setParams = useCallback(
    (patch: Record<string, string | undefined>, keepPage = false) => {
      const p = new URLSearchParams(searchParams.toString())
      for (const [k, v] of Object.entries(patch)) {
        if (v) p.set(k, v)
        else p.delete(k)
      }
      if (!keepPage) p.delete('page')
      const qs = p.toString()
      router.push(qs ? `${path}?${qs}` : path)
    },
    [searchParams, router, path],
  )

  function handleFilterChange(patch: Partial<FilterState>) {
    const update: Record<string, string | undefined> = {}
    if ('sort' in patch) update.sort = patch.sort !== 'popular' ? patch.sort : undefined
    if ('minPrice' in patch) update.min_price = patch.minPrice || undefined
    if ('maxPrice' in patch) update.max_price = patch.maxPrice || undefined
    if ('availableOnly' in patch) update.available = patch.availableOnly ? '1' : undefined
    setParams(update)
  }

  return (
    <section aria-labelledby="store-products" className="mt-8">
      <h2 id="store-products" className="mb-4 text-[1.5rem] font-bold tracking-[-0.03em]">
        Products
      </h2>
      <ProductFilters filters={filters} totalResults={data?.total} onFilterChange={handleFilterChange} onReset={() => router.push(path)} />
      <ProductGrid
        products={data?.items}
        loading={isLoading}
        error={error}
        emptyTitle="No products here"
        emptyDescription="This store has nothing matching those filters."
      />
      <ProductPagination
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setParams({ page: p === 1 ? undefined : String(p) }, true)}
        total={data?.total}
        pageSize={LIMIT}
      />
    </section>
  )
}

export function VendorDetailPage({ slug }: { slug: string }) {
  const { data: vendor, isLoading, error } = useVendor(slug)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 w-full rounded-[20px]" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    )
  }
  if (error || !vendor) {
    return <EmptyState title="Store not found" description="This store may no longer be available." />
  }

  const closed = vendor.status !== 'active' || vendor.is_open === false
  const reviews = vendor.review_count ?? 0

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Stores', href: ROUTES.vendors }, { label: vendor.name }]} />

      <StoreHero
        id={vendor.id}
        name={vendor.name}
        logoUrl={vendor.logo_url}
        place={formatVendorLocation(vendor.city, vendor.state) || undefined}
        status={vendor.status !== 'active' ? { label: vendor.status, tone: 'neutral' } : closed ? { label: 'Closed', tone: 'closed' } : { label: 'Open', tone: 'open' }}
        description={vendor.description}
      >
        <FollowButton vendorId={vendor.id} name={vendor.name} />
      </StoreHero>

      {closed && vendor.status === 'active' && (
        <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          This store is closed right now. You can browse, but new orders aren&apos;t being taken.
        </p>
      )}

      <Link
        href={ROUTES.vendorReviews(slug)}
        className="mt-5 flex min-h-14 items-center gap-2 border-b border-border px-1 text-[0.95rem] font-bold transition-colors hover:text-info"
      >
        <span className="flex-1">Store reviews</span>
        {reviews > 0 ? (
          <span className="inline-flex items-center gap-1.5 font-normal">
            <Star className="h-4 w-4 fill-[#ffb52e] text-[#ffb52e]" aria-hidden />
            {vendor.rating?.toFixed(1)} ({reviews})
          </span>
        ) : (
          <span className="font-normal text-muted-foreground">No reviews yet</span>
        )}
        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
      </Link>

      <VendorProducts vendorId={vendor.id} path={ROUTES.vendor(slug)} />
    </div>
  )
}
