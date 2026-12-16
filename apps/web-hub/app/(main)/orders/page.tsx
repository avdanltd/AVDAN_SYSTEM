import { Suspense } from 'react'

import { OrdersPage } from '@/modules/hub/components/orders-page'

export default function Page() {
  // The open tab comes from the query string.
  return (
    <Suspense>
      <OrdersPage />
    </Suspense>
  )
}
