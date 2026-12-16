'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search } from 'lucide-react'
import { cn } from '@avdan/ui'

import { Chip } from '@/components/common/chip'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ROUTES } from '@/config/routes'
import { ProductGrid } from '@/modules/products/components/product-grid'
import { VendorCard } from '@/modules/vendors/components/vendor-card'
import { VendorCardSkeleton } from '@/modules/vendors/components/vendor-card-skeleton'
import { useSearch } from '../hooks/use-search'

const SUGGESTIONS = ['Phone', 'Shoes', 'Rice', 'Blender']
const storeGrid = 'grid grid-cols-2 gap-x-3 gap-y-5 min-[701px]:gap-x-5 min-[701px]:gap-y-7 min-[1001px]:grid-cols-4'

export function SearchResultsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const q = (searchParams.get('q') ?? '').trim()
  const tab: 'products' | 'vendors' = searchParams.get('type') === 'vendors' ? 'vendors' : 'products'

  const { data, isLoading } = useSearch(q, 'all', true)
  const products = data?.products ?? []
  const vendors = data?.vendors ?? []

  function go(type: 'products' | 'vendors') {
    router.replace(`${ROUTES.search}?q=${encodeURIComponent(q)}&type=${type}`)
  }

  const tabs = [
    { key: 'products' as const, label: `Products (${isLoading ? '…' : products.length})` },
    { key: 'vendors' as const, label: `Stores (${isLoading ? '…' : vendors.length})` },
  ]

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Search' }]} />
      <PageHead title={q ? `Results for “${q}”` : 'Search'} intro={q ? undefined : 'Search products and stores across AVDAN.'} />

      {!q ? (
        <div className="flex flex-col items-center gap-3 py-14 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-info">
            <Search className="h-7 w-7" />
          </span>
          <h2 className="text-xl font-bold">What are you looking for?</h2>
          <p className="text-muted-foreground">Use the search box at the top, or try one of these.</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
              <Chip key={s} href={`${ROUTES.search}?q=${encodeURIComponent(s)}`}>
                {s}
              </Chip>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div role="tablist" className="mb-6 flex gap-1 border-b border-border">
            {tabs.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => go(t.key)}
                className={cn(
                  '-mb-px min-h-12 border-b-[3px] px-4 text-[0.95rem] font-bold transition-colors',
                  tab === t.key ? 'border-primary text-info' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'products' && (
            <ProductGrid
              products={products}
              loading={isLoading}
              emptyTitle="No matching products"
              emptyDescription="Check your spelling or try a shorter search."
            />
          )}

          {tab === 'vendors' && (
            <div className={storeGrid}>
              {isLoading
                ? Array.from({ length: 4 }).map((_, i) => <VendorCardSkeleton key={i} />)
                : vendors.map((v) => <VendorCard key={v.id} vendor={v} />)}
              {!isLoading && vendors.length === 0 && (
                <p className="col-span-full py-10 text-center text-muted-foreground">
                  No matching stores. Check your spelling or try a shorter search.
                </p>
              )}
            </div>
          )}

          {!isLoading && products.length === 0 && vendors.length === 0 && (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <span className="w-full text-center text-sm text-muted-foreground">Try one of these instead</span>
              {SUGGESTIONS.map((s) => (
                <Chip key={s} href={`${ROUTES.search}?q=${encodeURIComponent(s)}`}>
                  {s}
                </Chip>
              ))}
            </div>
          )}

          {tab === 'products' && vendors.length > 0 && (
            <section className="mt-12">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-2xl font-bold tracking-tight">Matching stores</h2>
                <Link
                  href={`${ROUTES.search}?q=${encodeURIComponent(q)}&type=vendors`}
                  className="inline-flex min-h-11 items-center font-bold text-info hover:underline hover:underline-offset-4"
                >
                  See stores
                </Link>
              </div>
              <div className={storeGrid}>
                {vendors.slice(0, 4).map((v) => (
                  <VendorCard key={v.id} vendor={v} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
