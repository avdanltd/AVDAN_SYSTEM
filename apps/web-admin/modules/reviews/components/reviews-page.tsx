'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { AdminReview } from '@avdan/types'
import {
  ActionDialog,
  Button,
  FilterBar,
  FilterSelect,
  FilterTabs,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  StarRating,
  StateView,
  StatusPill,
  type RecordColumn,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { formatDate } from '@/lib/format'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useAdminReviews, useDismissReports, useHideReview, useUnhideReview } from '../hooks/use-reviews'

const OUTCOME_LABEL: Record<string, string> = {
  COMPLETED: 'Delivered',
  DELIVERED: 'Delivered',
  PAYMENT_RELEASE_PENDING: 'Delivered',
  PAYMENT_RELEASED: 'Delivered',
  CANCELLED: 'Cancelled',
  VENDOR_REJECTED: 'Rejected by vendor',
  REFUND_INITIATED: 'Refunded',
  DISPUTE_RESOLVED: 'Dispute resolved',
}

const TARGET_LABEL: Record<string, string> = { product: 'Product', vendor: 'Vendor', rider: 'Rider' }

type Action = { kind: 'hide' | 'restore' | 'dismiss'; review: AdminReview }

function subject(r: AdminReview): string {
  if (r.target_type === 'product') return r.product_name ?? 'Product'
  if (r.target_type === 'rider') return r.rider_name ?? 'Rider'
  return r.vendor_name ?? 'Vendor'
}

/** Moderation is admin only; Support opening the address is told so and nothing is fetched. */
export function ReviewsPage() {
  const { role } = useSession()
  if (role === null) return null
  if (role !== 'admin') {
    return (
      <PageWrapper>
        <PageHeader className="mb-0" title="Reviews" />
        <StateView
          art="lock"
          title="Administrators only"
          message="Review moderation is not available to your account."
          action={{ label: 'Go to dashboard', href: ROUTES.home }}
        />
      </PageWrapper>
    )
  }
  return <ReviewModeration />
}

function ReviewModeration() {
  const [status, setStatus] = useState('visible')
  const [target, setTarget] = useState('ALL')
  const [lowOnly, setLowOnly] = useState(false)
  const [reportedOnly, setReportedOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [action, setAction] = useState<Action | null>(null)
  const hide = useHideReview()
  const unhide = useUnhideReview()
  const dismiss = useDismissReports()

  const params: Record<string, string> = { page: String(page), page_size: '20' }
  if (status !== 'ALL') params.status = status
  if (target !== 'ALL') params.target_type = target
  if (lowOnly) params.max_rating = '2'
  if (reportedOnly) params.reported = 'true'
  const query = useAdminReviews(params)
  const total = query.data?.total ?? 0
  const pageSize = query.data?.page_size || 20
  const filtered = target !== 'ALL' || lowOnly || reportedOnly

  function close() {
    hide.reset()
    unhide.reset()
    dismiss.reset()
    setAction(null)
  }

  const columns: RecordColumn<AdminReview>[] = [
    {
      key: 'about',
      header: 'About',
      primary: true,
      cell: (r) => (
        <div>
          <p className="font-bold">{subject(r)}</p>
          <p className="text-xs text-muted-foreground">
            {TARGET_LABEL[r.target_type] ?? r.target_type}
            {r.target_type === 'product' && r.vendor_name ? ` · ${r.vendor_name}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'reviewer',
      header: 'Reviewer',
      cell: (r) => (
        <div>
          <p>{r.customer_name ?? 'Customer'}</p>
          <p className="text-xs text-muted-foreground">{formatDate(r.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'rating',
      header: 'Rating',
      cell: (r) => (
        <span role="img" aria-label={`${r.rating} out of 5`} className="inline-flex">
          <StarRating value={r.rating} size={14} />
        </span>
      ),
    },
    {
      key: 'comment',
      header: 'Review',
      className: 'lg:max-w-sm',
      cell: (r) => (
        <div>
          <p className="whitespace-pre-wrap">{r.comment ?? <span className="text-muted-foreground">No comment</span>}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            <Link href={ROUTES.order(r.order_id)} className="font-bold text-info underline-offset-2 hover:underline">
              Order
            </Link>{' '}
            · {OUTCOME_LABEL[r.order_outcome] ?? r.order_outcome}
          </p>
          {r.status === 'hidden' && (
            <p className="mt-1 text-xs text-destructive">
              Hidden by {r.hidden_by_name ?? 'an admin'}: {r.hidden_reason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'reports',
      header: 'Reports',
      cell: (r) =>
        (r.report_count ?? 0) > 0 ? (
          <div>
            <StatusPill tone="red">
              {r.report_count} report{r.report_count === 1 ? '' : 's'}
            </StatusPill>
            <p className="mt-1 text-xs text-muted-foreground">{r.report_reasons?.join(', ')}</p>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { key: 'status', header: 'Status', cell: (r) => <RecordStatusPill status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      cell: (r) =>
        r.status === 'visible' ? (
          <>
            <Button size="sm" variant="outline" className="min-h-11" onClick={() => setAction({ kind: 'hide', review: r })}>
              Hide
            </Button>
            {(r.report_count ?? 0) > 0 && (
              <Button size="sm" variant="ghost" className="min-h-11 text-info" onClick={() => setAction({ kind: 'dismiss', review: r })}>
                Dismiss reports
              </Button>
            )}
          </>
        ) : (
          <Button size="sm" variant="outline" className="min-h-11" onClick={() => setAction({ kind: 'restore', review: r })}>
            Restore
          </Button>
        ),
    },
  ]

  const dialog = {
    hide: {
      title: 'Hide this review?',
      description: 'It will stop counting toward the rating and disappear from the storefront. You can restore it later. Your name is recorded.',
      confirm: 'Hide review',
      mutation: hide,
    },
    restore: {
      title: 'Restore this review?',
      description: 'It will show on the storefront again and count toward the rating.',
      confirm: 'Restore review',
      mutation: unhide,
    },
    dismiss: {
      title: 'Dismiss reports?',
      description: 'The review stays up and its open reports are closed.',
      confirm: 'Dismiss reports',
      mutation: dismiss,
    },
  }[action?.kind ?? 'hide']

  return (
    <PageWrapper>
      <PageHeader
        className="mb-0"
        title="Reviews"
        description="Customer ratings left after an order ends. Hidden reviews stop counting toward ratings and leave the storefront."
      />

      <FilterTabs
        label="Review visibility"
        value={status}
        onChange={(v) => { setStatus(v); setPage(1) }}
        options={[
          { value: 'visible', label: 'Visible' },
          { value: 'hidden', label: 'Hidden' },
          { value: 'ALL', label: 'All' },
        ]}
      />
      <FilterBar>
        <FilterSelect
          label="Review type"
          value={target}
          onChange={(v) => { setTarget(v); setPage(1) }}
          options={[
            { value: 'ALL', label: 'All types' },
            { value: 'product', label: 'Products' },
            { value: 'vendor', label: 'Vendors' },
            { value: 'rider', label: 'Riders' },
          ]}
        />
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-info" checked={reportedOnly} onChange={(e) => { setReportedOnly(e.target.checked); setPage(1) }} />
          Reported only
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-info" checked={lowOnly} onChange={(e) => { setLowOnly(e.target.checked); setPage(1) }} />
          Low ratings (1–2★)
        </label>
      </FilterBar>

      <RecordTable
        label="Review moderation"
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={query.isLoading}
        error={query.isError && "Couldn't load reviews."}
        onRetry={() => void query.refetch()}
        filtered={filtered}
        onClearFilters={() => { setTarget('ALL'); setLowOnly(false); setReportedOnly(false); setPage(1) }}
        empty={{ art: 'review', title: 'No reviews here yet' }}
        pagination={{ page, pages: Math.ceil(total / pageSize), total, pageSize, noun: 'reviews', onPageChange: setPage }}
      />

      <ActionDialog
        key={action ? `${action.kind}-${action.review.id}` : 'closed'}
        open={action !== null}
        onOpenChange={(open) => !open && close()}
        title={dialog.title}
        description={dialog.description}
        confirmLabel={dialog.confirm}
        destructive={action?.kind === 'hide'}
        reason={action?.kind === 'hide' ? { label: 'Reason', placeholder: 'e.g. abusive language, spam, wrong vendor', minLength: 3, maxLength: 500 } : undefined}
        loading={dialog.mutation.isPending}
        error={dialog.mutation.error?.message}
        onConfirm={({ reason }) => {
          if (!action) return
          const id = action.review.id
          if (action.kind === 'hide') hide.mutate({ id, reason }, { onSuccess: close })
          else if (action.kind === 'restore') unhide.mutate(id, { onSuccess: close })
          else dismiss.mutate(id, { onSuccess: close })
        }}
      >
        {action?.review.comment && <p className="rounded-xl bg-secondary p-3 text-sm">{action.review.comment}</p>}
      </ActionDialog>
    </PageWrapper>
  )
}
