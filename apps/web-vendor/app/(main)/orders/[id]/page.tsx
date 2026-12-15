import { Suspense } from 'react'
import { OrderDetailPage } from '@/modules/orders/components/order-detail-page'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <OrderDetailPage id={id} />
    </Suspense>
  )
}
