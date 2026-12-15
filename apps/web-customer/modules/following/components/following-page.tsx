'use client'

import { useEffect, useState } from 'react'
import { Store } from 'lucide-react'
import { EmptyState } from '@avdan/ui'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { VendorGrid } from '@/modules/vendors/components/vendor-grid'
import { useVendors } from '@/modules/vendors/hooks/use-vendors'
import { ROUTES } from '@/config/routes'
import { useFollowingStore } from '../store/following.store'

/** Stores the customer follows. Held on this device until the follow endpoint exists. */
export function FollowingPage() {
  const ids = useFollowingStore((s) => s.ids)
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const { data, isLoading, error } = useVendors({
    ids: ids.slice(0, 100).join(','),
    group: 'false',
    page_size: '100',
  })

  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Followed stores' }]} />
      <PageHead title="Followed stores" intro={ready && ids.length > 0 ? `${ids.length} ${ids.length === 1 ? 'store' : 'stores'}` : undefined} />

      {ready && ids.length === 0 ? (
        <EmptyState
          icon={<Store className="h-10 w-10" />}
          title="You are not following any store"
          description="Follow a store from its page to find it quickly here."
          action={{ label: 'Explore stores', onClick: () => window.location.assign(ROUTES.vendors) }}
        />
      ) : (
        <VendorGrid vendors={data?.items} loading={!ready || isLoading} error={error} />
      )}
    </div>
  )
}
