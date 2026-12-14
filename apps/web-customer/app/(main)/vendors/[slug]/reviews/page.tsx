import { VendorReviewsPage } from '@/modules/vendors/components/vendor-reviews-page'

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <VendorReviewsPage slug={slug} />
}
