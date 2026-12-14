import { RiderLivePage } from '@/modules/analytics/components/rider-live-page'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <RiderLivePage id={id} />
}
