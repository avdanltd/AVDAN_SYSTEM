'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MapPin, Star } from 'lucide-react'
import { formatVendorLocation } from '@avdan/types'
import { EmptyState, Skeleton, cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { Crumbs } from '@/components/common/page-head'
import { ProductGrid } from '@/modules/products/components/product-grid'
import { ProductFilters, type FilterState } from '@/modules/products/components/product-filters'
import { ProductPagination } from '@/modules/products/components/product-pagination'
import { useProducts } from '@/modules/products/hooks/use-products'
import { useBusiness } from '../hooks/use-business'
import { StoreHero } from './store-hero'

const LIMIT = 12

/**
 * One brand, several branches. Each branch is its own store (its own products, stock and pickup
 * point), so shopping always happens at a branch: pick one below, or browse products from all of
 * them. Every product says which branch it comes from.
 */
export function BusinessPage({ slug }: { slug: string }) {
  const { data: biz, isLoading, error } = useBusiness(slug)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<FilterState>({ sort: 'popular', minPrice: '', maxPrice: '', availableOnly: false })
  const { data: products, isLoading: loadingProducts, error: productsError } = useProducts({
    business_slug: slug,
    page,
    limit: LIMIT,
    sort: filters.sort as 'popular' | 'newest' | 'price_asc' | 'price_desc',
    min_price_kobo: filters.minPrice ? Math.round(Number(filters.minPrice) * 100) : undefined,
    max_price_kobo: filters.maxPrice ? Math.round(Number(filters.maxPrice) * 100) : undefined,
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 w-full rounded-[20px]" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    )
  }
  if (error || !biz) {
    return <EmptyState title="Business not found" description="It may have been removed, or the link is wrong." />
  }

  const totalPages = products ? Math.max(1, Math.ceil(products.total / LIMIT)) : 1

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Stores', href: ROUTES.vendors }, { label: biz.name }]} />
      <StoreHero
        id={biz.id}
        name={biz.name}
        logoUrl={biz.logo_url}
        status={{ label: `${biz.branch_count} branches`, tone: 'neutral' }}
        description={biz.description}
      >
        {biz.review_count > 0 && (
          <span className="inline-flex items-center gap-1.5 text-[0.92rem] font-bold">
            <Star className="h-4 w-4 fill-[#ffb52e] text-[#ffb52e]" aria-hidden />
            {biz.rating.toFixed(1)}
            <span className="font-normal text-muted-foreground">({biz.review_count})</span>
          </span>
        )}
      </StoreHero>

      <section aria-labelledby="branches-heading" className="mt-8">
        <h2 id="branches-heading" className="mb-4 text-[1.5rem] font-bold tracking-[-0.03em]">
          Branches
        </h2>
        <div className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 min-[900px]:grid-cols-3">
          {biz.branches.map((b) => {
            const place = formatVendorLocation(b.city, b.state)
            const closed = b.is_open === false
            return (
              <Link key={b.id} href={ROUTES.vendor(b.slug)} className="group flex h-full flex-col gap-2 rounded-2xl border border-border bg-background p-4 transition-shadow hover:shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="line-clamp-2 text-[1.05rem] font-bold tracking-[-0.02em] group-hover:text-info">{b.name}</h3>
                  <span className={cn('shrink-0 rounded-md px-2 py-0.5 text-[0.78rem] font-bold', closed ? 'bg-destructive/10 text-destructive' : 'bg-success-muted text-success')}>
                    {closed ? 'Closed' : 'Open'}
                  </span>
                </div>
                {place && (
                  <p className="flex items-center gap-1 text-[0.82rem] text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="line-clamp-1">{place}</span>
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between pt-3 text-[0.82rem] text-muted-foreground">
                  {b.review_count && b.review_count > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-foreground">
                      <Star className="h-3.5 w-3.5 fill-[#ffb52e] text-[#ffb52e]" aria-hidden />
                      {b.rating.toFixed(1)}
                    </span>
                  ) : (
                    <span>No reviews yet</span>
                  )}
                  <span className="inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-[0.875rem] font-bold text-foreground group-hover:border-info group-hover:text-info">
                    Shop this branch
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="products-heading" className="mt-8">
        <h2 id="products-heading" className="mb-4 text-[1.5rem] font-bold tracking-[-0.03em]">
          Products from all branches
        </h2>
        <ProductFilters
          filters={filters}
          totalResults={products?.total}
          onFilterChange={(patch) => {
            setFilters((f) => ({ ...f, ...patch }))
            setPage(1)
          }}
          onReset={() => {
            setFilters({ sort: 'popular', minPrice: '', maxPrice: '', availableOnly: false })
            setPage(1)
          }}
        />
        <ProductGrid
          products={products?.items}
          loading={loadingProducts}
          error={productsError}
          emptyTitle="No products yet"
          emptyDescription="These branches haven't listed anything matching that."
        />
        <ProductPagination page={page} totalPages={totalPages} onPageChange={setPage} total={products?.total} pageSize={LIMIT} />
      </section>
    </div>
  )
}
