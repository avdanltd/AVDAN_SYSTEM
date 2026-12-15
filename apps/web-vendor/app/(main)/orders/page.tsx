import { Suspense } from 'react'
import { OrdersPage } from '@/modules/orders/components/orders-page'

export default function Page() {
  return (
    <Suspense>
      <OrdersPage />
    </Suspense>
  )
}
