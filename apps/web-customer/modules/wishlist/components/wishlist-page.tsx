'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Heart } from 'lucide-react'
import { Button, EmptyState } from '@avdan/ui'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ProductGrid } from '@/modules/products/components/product-grid'
import { useProducts } from '@/modules/products/hooks/use-products'
import { ROUTES } from '@/config/routes'
import { useWishlistStore } from '../store/wishlist.store'

/** Saved products. They live on this device for now; the page reads whatever ids are saved. */
export function WishlistPage() {
  const ids = useWishlistStore((s) => s.ids)
  // The saved list comes from localStorage, so it is only known once the browser has it.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const shown = ids.slice(0, 100)
  const { data, isLoading, error } = useProducts({ ids: shown, limit: 100 })
  const gone = data ? Math.max(0, shown.length - data.items.length) : 0

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Wishlist' }]} />
      <PageHead title="Wishlist" intro={ready && ids.length > 0 ? `${ids.length} saved ${ids.length === 1 ? 'item' : 'items'}` : undefined} />

      {ready && ids.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-10 w-10" />}
          title="Nothing saved yet"
          description="Tap the heart on any product to keep it here."
          action={{ label: 'Browse products', onClick: () => window.location.assign(ROUTES.products) }}
        />
      ) : (
        <>
          <ProductGrid
            products={data?.items}
            loading={!ready || isLoading}
            error={error}
            skeletonCount={Math.min(Math.max(ids.length, 4), 10)}
            emptyTitle="Your saved items are unavailable"
            emptyDescription="They may be sold out or no longer listed."
          />
          {gone > 0 && (
            <p className="mt-6 text-[0.9rem] text-muted-foreground">
              {gone} saved {gone === 1 ? 'item is' : 'items are'} sold out or no longer listed, so {gone === 1 ? 'it is' : 'they are'} hidden.{' '}
              <Button asChild variant="link" className="h-auto p-0">
                <Link href={ROUTES.products}>Keep browsing</Link>
              </Button>
            </p>
          )}
        </>
      )}
    </div>
  )
}
