'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'

import { ActionDialog, Button, InlineError, Notice, PageBody, PageHeader, Skeleton, StateView, formatDateTime, useOnline, type NoticeTone } from '@avdan/ui'
import { ApiClientError } from '@/lib/api-client'
import { ROUTES } from '@/config/routes'
import { useHubOrder } from '../hooks/use-hub-order'
import { useRemediation, type RemediationStep } from '../hooks/use-remediation'
import { displayStatus, shortId } from '../lib/hub-status'
import { HubGate } from './hub-gate'
import { HubStatusPill } from './hub-status-pill'
import { OrderAction } from './order-action'
import { OrderItems } from './order-items'
import { OrderSummary } from './order-summary'
import { ParcelProgress } from './parcel-progress'

const GUIDE: Record<string, { title: string; text: string; tone?: NoticeTone }> = {
  READY_FOR_PICKUP: { title: 'Awaiting pickup', text: 'The assigned rider will collect from the vendor.' },
  PICKED_UP: { title: 'Picked up', text: 'Wait for the rider to begin transit to your hub.' },
  IN_TRANSIT_TO_HUB: { title: 'Parcel on its way', text: 'Receive the parcel only once it arrives at your hub.' },
  ARRIVED_AT_HUB: { title: 'Ready to receive', text: 'Confirm physical receipt before starting QA.', tone: 'gold' },
  AT_HUB: { title: 'Parcel at hub', text: 'Wait until the order enters quality check. Refresh for the latest status.' },
  QA_IN_PROGRESS: { title: 'Quality inspection due', text: 'Check the items and record the inspection result.' },
  QA_PASSED: { title: 'Passed inspection', text: 'Awaiting collection by the assigned rider.', tone: 'green' },
  QA_FAILED: { title: 'Failed inspection', text: 'The vendor has been notified. Keep the parcel aside until you send it back.', tone: 'red' },
  VENDOR_REMEDIATION: { title: 'With the vendor for correction', text: 'Mark the replacement as received when it reaches the hub. A new inspection then starts.', tone: 'gold' },
  OUT_FOR_DELIVERY: { title: 'With delivery rider', text: 'No hub action is required.' },
  DELIVERED: { title: 'Delivered', text: 'No hub action is required.', tone: 'green' },
  FAILED_DELIVERY: { title: 'Delivery failed', text: 'Contact operations if the parcel returns to this hub.', tone: 'gold' },
}

const BACK = (
  <Link href={ROUTES.orders} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-bold text-info hover:underline">
    <ArrowLeft className="h-4 w-4" aria-hidden />
    Back to orders
  </Link>
)

function Detail({ orderId }: { orderId: string }) {
  const { data: order, isLoading, error, refetch } = useHubOrder(orderId)
  const { mutate: remediate, isPending: remediating } = useRemediation()
  const [confirmStep, setConfirmStep] = useState<RemediationStep | null>(null)
  const online = useOnline()

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-60 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    )
  }
  if (!order) {
    const unavailable = error instanceof ApiClientError && error.status < 500
    return unavailable ? (
      <StateView art="lock" title="Order unavailable" message="This order may not exist, or it may not belong to your hub." action={{ label: 'Back to orders', href: ROUTES.orders }} />
    ) : (
      <StateView art="error" title="Could not load this order" message="Check your connection and try again." action={{ label: 'Try again', onClick: () => void refetch() }} />
    )
  }

  const guide = GUIDE[displayStatus(order.status)] ?? { title: 'No action required', text: 'This order is outside the hub workflow.' }
  const nextStep: RemediationStep | null =
    order.status === 'QA_FAILED' ? 'send-back' : order.status === 'VENDOR_REMEDIATION' ? 'replacement-received' : null

  return (
    <>
      <PageHeader
        title={`Order #${shortId(order.id)}`}
        description="Parcel and inspection information."
        actions={
          <>
            <OrderAction order={order} />
            {nextStep && (
              <Button className="min-h-11 font-bold" disabled={remediating || !online} onClick={() => setConfirmStep(nextStep)}>
                {nextStep === 'send-back' ? 'Send back to vendor' : 'Replacement received'}
              </Button>
            )}
          </>
        }
      />
      {error && <InlineError message="Could not refresh. Showing the last details loaded." onRetry={() => void refetch()} />}
      <div className="flex flex-wrap items-center gap-3">
        <HubStatusPill status={order.status} />
        <span className="text-xs text-muted-foreground">Updated {formatDateTime(order.updated_at)}</span>
      </div>
      <Notice tone={guide.tone ?? 'blue'}>
        <strong className="block">{guide.title}</strong>
        {guide.text}
      </Notice>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.55fr)_minmax(260px,1fr)]">
        <div className="min-w-0 space-y-4">
          <OrderItems order={order} />
          <OrderSummary order={order} />
        </div>
        <aside>
          <ParcelProgress status={order.status} />
        </aside>
      </div>

      <ActionDialog
        open={confirmStep !== null}
        onOpenChange={(open) => !open && setConfirmStep(null)}
        title={confirmStep === 'send-back' ? 'Send back to vendor?' : 'Replacement received?'}
        description={
          confirmStep === 'send-back'
            ? 'Confirm that the failed parcel has left the hub for the vendor.'
            : 'Confirm that the vendor’s replacement is at the hub. A new inspection starts.'
        }
        loading={remediating}
        onConfirm={() => {
          if (!confirmStep) return
          remediate({ orderId: order.id, step: confirmStep }, { onSettled: () => setConfirmStep(null) })
        }}
      />
    </>
  )
}

export function OrderDetailPage({ orderId }: { orderId: string }) {
  return (
    <PageBody>
      {BACK}
      <HubGate>
        <Detail orderId={orderId} />
      </HubGate>
    </PageBody>
  )
}
