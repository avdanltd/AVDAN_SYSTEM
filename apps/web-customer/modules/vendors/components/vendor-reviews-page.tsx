'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { EmptyState, Skeleton } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { ReviewList } from '@/modules/reviews/components/review-list'
import { useVendor } from '../hooks/use-vendor'

export function VendorReviewsPage({ slug }: { slug: string }) {
  const { data: vendor, isLoading, error } = useVendor(slug)

  if (isLoading) return <Skeleton className="h-48 w-full rounded-xl" />
  if (error || !vendor) {
    return <EmptyState title="Vendor not found" description="This vendor may no longer be available." />
  }

  return (
    <div className="space-y-6">
      <Link
        href={ROUTES.vendor(slug)}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {vendor.name}
      </Link>
      <ReviewList target="vendor" id={vendor.id} title={`Reviews of ${vendor.name}`} />
    </div>
  )
}
