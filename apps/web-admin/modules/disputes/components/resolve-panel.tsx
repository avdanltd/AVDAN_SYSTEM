'use client'

import { useRef, useState } from 'react'

import {
  ActionDialog,
  Button,
  InlineError,
  Input,
  Label,
  Notice,
  Panel,
  Textarea,
  formatNaira,
  nairaTextToKobo,
} from '@avdan/ui'
import { useResolveDispute } from '../hooks/use-resolve-dispute'
import type { DisputeOrder, ResolveDisputePayload } from '../types'
import { shortRef } from './labels'

type Decision = ResolveDisputePayload['resolution']

const DECISIONS: { value: Decision; label: string }[] = [
  { value: 'release_to_vendor', label: 'Release to vendor' },
  { value: 'refund_to_customer', label: 'Refund the customer' },
  { value: 'split', label: 'Split the payment' },
]

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <b className="tnum text-right">{value}</b>
    </div>
  )
}

export function ResolvePanel({
  disputeId,
  order,
  orderFailed,
  onRetryOrder,
}: {
  disputeId: string
  order: DisputeOrder | undefined
  orderFailed: boolean
  onRetryOrder: () => void
}) {
  const { mutate: resolve, isPending, error, reset } = useResolveDispute(disputeId)
  const [decision, setDecision] = useState<Decision | ''>('')
  const [reason, setReason] = useState('')
  const [vendorText, setVendorText] = useState('')
  const [refundText, setRefundText] = useState('')
  const [confirming, setConfirming] = useState(false)
  const sending = useRef(false)

  const paid = order ? order.total_kobo + order.delivery_fee_kobo : null
  const vendorKobo = nairaTextToKobo(vendorText)
  const refundKobo = nairaTextToKobo(refundText)
  const splitTotal = (vendorKobo ?? 0) + (refundKobo ?? 0)

  let splitError: string | null = null
  if (decision === 'split') {
    if ((vendorText && !vendorKobo) || (refundText && !refundKobo)) splitError = 'Enter amounts above zero, with at most two decimals.'
    else if (paid !== null && splitTotal > paid) splitError = `The two amounts add up to more than the ${formatNaira(paid)} the customer paid.`
  }
  const ready =
    decision !== '' && reason.trim() !== '' && paid !== null && !splitError && (decision !== 'split' || (!!vendorKobo && !!refundKobo))

  function confirm() {
    if (!decision || !ready || sending.current) return
    sending.current = true
    resolve(
      {
        resolution: decision,
        notes: reason,
        ...(decision === 'split' ? { vendor_amount_kobo: vendorKobo!, refund_amount_kobo: refundKobo! } : {}),
      },
      {
        onSuccess: () => setConfirming(false),
        onSettled: () => {
          sending.current = false
        },
      },
    )
  }

  return (
    <Panel>
      <h2 className="text-base font-bold">Resolve dispute</h2>
      <p className="mt-1 text-sm text-muted-foreground">Decisions move held money and are recorded in the audit log.</p>
      <div className="mt-4 flex flex-col gap-4">
        {orderFailed && (
          <InlineError message="Could not load the amount held, so this case cannot be resolved yet." onRetry={onRetryOrder} />
        )}
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-bold">Decision</legend>
          <div className="flex flex-wrap gap-2">
            {DECISIONS.map((d) => (
              <label
                key={d.value}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[11px] border border-border px-3 text-sm font-bold has-[:checked]:border-info has-[:checked]:bg-info-muted"
              >
                <input type="radio" name="decision" checked={decision === d.value} onChange={() => setDecision(d.value)} />
                {d.label}
              </label>
            ))}
          </div>
        </fieldset>
        {decision === 'split' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="split-vendor">Vendor receives (₦)</Label>
              <Input id="split-vendor" className="h-11" inputMode="decimal" value={vendorText} onChange={(e) => setVendorText(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="split-refund">Customer refund (₦)</Label>
              <Input id="split-refund" className="h-11" inputMode="decimal" value={refundText} onChange={(e) => setRefundText(e.target.value)} />
            </div>
            {order && paid !== null && (
              <p className="tnum text-xs text-muted-foreground sm:col-span-2">
                Customer paid {formatNaira(paid)}, including a {formatNaira(order.delivery_fee_kobo)} delivery fee (the rider is
                paid separately). Not allocated: {formatNaira(Math.max(paid - splitTotal, 0))}.
              </p>
            )}
            {splitError && (
              <p role="alert" className="text-sm font-bold text-destructive sm:col-span-2">
                {splitError}
              </p>
            )}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="resolution-reason">Resolution reason</Label>
          <Textarea
            id="resolution-reason"
            rows={3}
            placeholder="Explain the decision and the evidence behind it"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <Button
          className="min-h-11 self-start"
          disabled={!ready}
          onClick={() => {
            reset()
            setConfirming(true)
          }}
        >
          Review resolution
        </Button>
      </div>

      <ActionDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Confirm dispute resolution"
        requireText="CONFIRM"
        confirmLabel="Resolve dispute"
        destructive
        loading={isPending}
        disabled={!ready}
        error={error?.message}
        onConfirm={confirm}
      >
        <Notice tone="gold">Check the amounts and the evidence. This cannot be undone.</Notice>
        {order && paid !== null && (
          <div className="space-y-1.5">
            <Line label="Order" value={shortRef(order.id)} />
            <Line label="Decision" value={DECISIONS.find((d) => d.value === decision)?.label ?? '—'} />
            <Line label="Customer paid" value={formatNaira(paid)} />
            {decision === 'release_to_vendor' && <Line label="Released to" value={order.vendor_name ?? 'Vendor'} />}
            {decision === 'refund_to_customer' && (
              <>
                <Line label="Refunded to" value={order.customer_name ?? 'Customer'} />
                <Line label="Refund amount" value={formatNaira(paid)} />
              </>
            )}
            {decision === 'split' && (
              <>
                <Line label={`Vendor (${order.vendor_name ?? '—'})`} value={formatNaira(vendorKobo)} />
                <Line label={`Refund (${order.customer_name ?? '—'})`} value={formatNaira(refundKobo)} />
              </>
            )}
          </div>
        )}
      </ActionDialog>
    </Panel>
  )
}
