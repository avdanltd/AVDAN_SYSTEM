'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, ChevronRight, X } from 'lucide-react'

import { ActionDialog, InlineError, Notice, PageBody, PageHeader, Panel, Skeleton, StateView, Textarea, formatDateTime, orderStatusMeta, useOnline } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useEvidencePhotos } from '../hooks/use-evidence-photos'
import { useHubOrder } from '../hooks/use-hub-order'
import { useQaFail } from '../hooks/use-qa-fail'
import { useQaPass } from '../hooks/use-qa-pass'
import { actionErrorMessage } from '../lib/hub-errors'
import { displayStatus, shortId } from '../lib/hub-status'
import type { HubOrder } from '../types'
import { EvidencePhotos } from './evidence-photos'
import { HubGate } from './hub-gate'
import { HubStatusPill } from './hub-status-pill'
import { OrderItems } from './order-items'
import { OrderSummary } from './order-summary'

const NOTES_MAX = 1000

function DecisionButton({ tone, title, hint, disabled, onClick }: { tone: 'pass' | 'fail'; title: string; hint: string; disabled: boolean; onClick: () => void }) {
  const Icon = tone === 'pass' ? Check : X
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-[56px] w-full items-center gap-3 rounded-[11px] px-4 py-2 text-left font-bold text-white disabled:cursor-not-allowed disabled:opacity-55 ${tone === 'pass' ? 'bg-[#08714e]' : 'bg-[#b52838]'}`}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <span className="flex-1">
        {title}
        <span className="block text-xs font-normal text-white/85">{hint}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </button>
  )
}

function Workbench({ order }: { order: HubOrder }) {
  const router = useRouter()
  const online = useOnline()
  const pass = useQaPass()
  const fail = useQaFail()
  const evidence = useEvidencePhotos(order.id)
  const [notes, setNotes] = useState('')
  const [dialog, setDialog] = useState<'pass' | 'fail' | null>(null)

  const busy = pass.isPending || fail.isPending
  const blocked = busy || evidence.blocked || !online
  const reason = notes.trim()
  const done = { onSuccess: () => router.push(ROUTES.orders) }

  const close = () => {
    setDialog(null)
    pass.reset()
    fail.reset()
  }

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(300px,1fr)]">
      <div className="min-w-0 space-y-4">
        <OrderItems order={order} title="Items to check" description="Verify the parcel contents and condition against this order." />
        <Panel className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">Inspection notes</h2>
            <p className="text-[13px] text-muted-foreground">Required to fail an inspection. Saved with either result.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qa-notes" className="block text-[13px] font-bold">
              Notes / failure reason
            </label>
            <Textarea
              id="qa-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={NOTES_MAX}
              disabled={busy}
              placeholder="Describe defects, discrepancies or damage…"
              className="min-h-[115px] text-sm"
            />
            <div className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span>Do not include customer information.</span>
              <span className="tnum">
                {notes.length}/{NOTES_MAX}
              </span>
            </div>
          </div>
          <div className="border-t border-border pt-4">
            <EvidencePhotos evidence={evidence} disabled={busy} />
          </div>
          {evidence.blocked && <Notice tone="gold">Finish the uploads: retry or remove any failed photo before deciding.</Notice>}
        </Panel>
      </div>

      <aside className="min-w-0 space-y-4 md:sticky md:top-24">
        <Panel className="space-y-3">
          <div>
            <h2 className="text-lg font-bold">Inspection decision</h2>
            <p className="text-[13px] text-muted-foreground">Confirm only after checking all items.</p>
          </div>
          <DecisionButton tone="pass" title="Pass inspection" hint="Ready for rider pickup" disabled={blocked} onClick={() => setDialog('pass')} />
          <DecisionButton tone="fail" title="Fail inspection" hint="Failure reason required" disabled={blocked || !reason} onClick={() => setDialog('fail')} />
          <p className="text-xs text-muted-foreground">
            {reason ? 'Final decisions update the order status.' : 'Enter notes to enable a failure.'}
          </p>
        </Panel>
        <OrderSummary order={order} />
      </aside>

      <ActionDialog
        open={dialog === 'pass'}
        onOpenChange={(open) => !open && close()}
        title="Pass this inspection?"
        description="The parcel will wait at the hub for the rider to collect it. The rider is notified."
        confirmLabel="Confirm pass"
        loading={pass.isPending}
        disabled={evidence.blocked || !online}
        error={pass.error ? actionErrorMessage(pass.error) : null}
        onConfirm={() => pass.mutate({ orderId: order.id, notes }, done)}
      >
        {evidence.photos.length > 0 && <Notice tone="gold">Attached photos are not kept with a pass.</Notice>}
      </ActionDialog>

      <ActionDialog
        open={dialog === 'fail'}
        onOpenChange={(open) => !open && close()}
        title="Fail this inspection?"
        description="The vendor will be notified. Keep the parcel aside until you send it back."
        confirmLabel="Confirm failure"
        destructive
        loading={fail.isPending}
        disabled={evidence.blocked || !online || !reason}
        error={fail.error ? actionErrorMessage(fail.error) : null}
        onConfirm={() => fail.mutate({ orderId: order.id, notes: reason, evidence_urls: evidence.urls }, done)}
      />
    </div>
  )
}

function Inspection({ orderId }: { orderId: string }) {
  const { data: order, isLoading, error, refetch } = useHubOrder(orderId)

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    )
  }
  if (!order) {
    return <StateView art="error" title="Could not load this inspection" message="Check your connection and try again." action={{ label: 'Try again', onClick: () => void refetch() }} />
  }

  // Pass and fail exist only while the order is being inspected (the API refuses otherwise).
  const inQa = order.status === 'QA_IN_PROGRESS'

  return (
    <>
      <PageHeader title="Quality inspection" description={`Order #${shortId(order.id)} · ${order.vendor_name ?? 'Vendor unavailable'}`} />
      {error && <InlineError message="Could not refresh. Showing the last details loaded." onRetry={() => void refetch()} />}
      <div className="flex flex-wrap items-center gap-3">
        <HubStatusPill status={order.status} />
        {order.arrived_at && <span className="text-xs text-muted-foreground">Arrived {formatDateTime(order.arrived_at)}</span>}
      </div>
      {inQa ? (
        <Workbench order={order} />
      ) : (
        <StateView
          art="review"
          title="No inspection actions"
          message={`This order reads “${orderStatusMeta(displayStatus(order.status)).label}”. Only received parcels awaiting QA can be inspected.`}
          action={{ label: 'View order', href: ROUTES.order(order.id) }}
        />
      )}
    </>
  )
}

export function QaPage({ orderId }: { orderId: string }) {
  return (
    <PageBody>
      <Link href={ROUTES.order(orderId)} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-bold text-info hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to order
      </Link>
      <HubGate>
        <Inspection orderId={orderId} />
      </HubGate>
    </PageBody>
  )
}
