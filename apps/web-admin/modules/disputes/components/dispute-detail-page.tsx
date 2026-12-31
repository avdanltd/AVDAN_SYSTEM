'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { Notice, PageHeader, Panel, RecordStatusPill, Skeleton, StateView, formatDateTime, formatNaira } from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { ApiClientError } from '@/lib/api-client'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useAdminDispute } from '../hooks/use-admin-dispute'
import { useDisputeOrder } from '../hooks/use-dispute-orders'
import { raisedBy, shortRef, words } from './labels'
import { EvidenceList } from './evidence-panel'
import { ResolvePanel } from './resolve-panel'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-t border-border py-2.5 text-sm first:border-t-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-bold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

function BackLink() {
  return (
    <Link href={ROUTES.disputes} className="-mb-2 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-bold text-info hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden /> All disputes
    </Link>
  )
}

export function DisputeDetailPage({ disputeId }: { disputeId: string }) {
  const { data: dispute, isLoading, error, refetch } = useAdminDispute(disputeId)
  const orderQuery = useDisputeOrder(dispute?.order_id)
  const order = orderQuery.data
  const isAdmin = useCan('disputes:resolve')

  if (isLoading) {
    return (
      <PageWrapper>
        <BackLink />
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      </PageWrapper>
    )
  }

  if (!dispute) {
    // 422 is what a malformed id in the address gets.
    const missing = error instanceof ApiClientError && (error.status === 404 || error.status === 422)
    return (
      <PageWrapper>
        <BackLink />
        {missing || !error ? (
          <StateView art="search" title="Dispute not found" message="This dispute does not exist." />
        ) : (
          <StateView
            art="error"
            title="Could not load this dispute"
            message="Check your connection and try again."
            action={{ label: 'Retry', onClick: () => void refetch() }}
          />
        )}
      </PageWrapper>
    )
  }

  const isOpen = dispute.status !== 'resolved' && dispute.status !== 'closed'

  return (
    <PageWrapper>
      <BackLink />
      <PageHeader
        title={`Dispute ${shortRef(dispute.id)}`}
        description={`Order ${shortRef(dispute.order_id)} · Raised ${formatDateTime(dispute.created_at)} WAT`}
        actions={<RecordStatusPill status={dispute.status} />}
      />
      <ReadOnlyNotice permission="disputes:resolve">You can read this case, but only an administrator can release or refund money.</ReadOnlyNotice>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="mb-2 text-base font-bold">Case information</h2>
          <dl>
            <Fact label="Raised by">{raisedBy(dispute, order)}</Fact>
            <Fact label="Order">
              <Link href={ROUTES.order(dispute.order_id)} className="text-info underline">
                {shortRef(dispute.order_id)}
              </Link>
            </Fact>
            <Fact label="Customer">{order?.customer_name ?? '—'}</Fact>
            <Fact label="Vendor">{order?.vendor_name ?? '—'}</Fact>
            <Fact label="Customer paid">{order ? formatNaira(order.total_kobo + order.delivery_fee_kobo) : '—'}</Fact>
            <Fact label="Delivery fee">{order ? formatNaira(order.delivery_fee_kobo) : '—'}</Fact>
            <Fact label="Reason">{words(dispute.reason)}</Fact>
          </dl>
        </Panel>
        <Panel>
          <h2 className="text-base font-bold">Statement</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{dispute.description}</p>
          <h2 className="mb-2 mt-5 text-base font-bold">Evidence</h2>
          <EvidenceList urls={dispute.evidence_urls} />
        </Panel>
      </div>

      {!isOpen && (
        <Panel>
          <h2 className="mb-2 text-base font-bold">Resolution</h2>
          <dl>
            <Fact label="Decision">{dispute.resolution ? words(dispute.resolution) : '—'}</Fact>
            <Fact label="Reason">{dispute.resolution_notes ?? '—'}</Fact>
            <Fact label="Resolved">{dispute.resolved_at ? `${formatDateTime(dispute.resolved_at)} WAT` : '—'}</Fact>
          </dl>
        </Panel>
      )}

      {isOpen &&
        (isAdmin ? (
          <ResolvePanel
            disputeId={disputeId}
            order={order}
            orderFailed={orderQuery.isError}
            onRetryOrder={() => void orderQuery.refetch()}
          />
        ) : (
          <Notice tone="blue">Waiting for an administrator's decision.</Notice>
        ))}
    </PageWrapper>
  )
}
