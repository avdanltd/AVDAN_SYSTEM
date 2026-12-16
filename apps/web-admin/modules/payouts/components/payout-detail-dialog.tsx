'use client'

import { useId, useRef, useState, type ReactNode } from 'react'
import { payoutStamp, type PayoutEvent, type PayoutRequest } from '@avdan/types'

import {
  Button,
  InlineError,
  Input,
  Label,
  Notice,
  ResponsiveDialog,
  Skeleton,
  StatusPill,
  Textarea,
  formatDateTime,
  formatNaira,
  koboToNairaText,
  nairaTextToKobo,
} from '@avdan/ui'
import {
  useApprovePayout,
  usePayout,
  usePayoutPinStatus,
  useRefreshPayout,
  useRejectPayout,
  useSetPayoutPin,
} from '../hooks/use-payouts'
import { STATUS_LABEL, STATUS_TONE, payoutRef } from './status'

const EVENT_LABEL: Record<string, string> = {
  REQUESTED: 'Requested by owner',
  APPROVED: 'Approved by admin',
  REJECTED: 'Rejected by admin',
  TRANSFER_SUCCESS: 'Bank transfer confirmed',
  TRANSFER_FAILED: 'Bank transfer failed, funds returned',
}

type Step = 'review' | 'reject' | 'confirm'

const onlyPin = (value: string) => value.replace(/\D/g, '').slice(0, 4)

function destinationOf(request: PayoutRequest) {
  const d = request.destination
  return {
    name: String(d?.account_name ?? '—'),
    bank: String(d?.bank_name ?? '—'),
    account: String(d?.account_number_masked ?? '—'),
  }
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-t border-border py-2 text-sm first:border-t-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tnum min-w-0 text-right font-bold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/** One request: review it, then reject it or approve an amount and confirm with the payout PIN.
 *  Mount with `key={id}` so nothing typed carries over to another request. */
export function PayoutDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const formId = useId()
  const { data: request, isLoading, isError, refetch } = usePayout(id)
  const approve = useApprovePayout()
  const reject = useRejectPayout()
  const refresh = useRefreshPayout()
  const pinStatus = usePayoutPinStatus()
  const setPinMutation = useSetPayoutPin()

  const [step, setStep] = useState<Step>('review')
  const [amountText, setAmountText] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [pin, setPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [repeatPin, setRepeatPin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Set synchronously, so a double click or Enter cannot send a second transfer before re-render.
  const sending = useRef(false)

  const busy = approve.isPending || reject.isPending || setPinMutation.isPending
  const pending = request?.status === 'REQUESTED'
  const current: Step = pending ? step : 'review'
  const needsPin = pinStatus.data ? !pinStatus.data.is_set : false

  const text = amountText ?? (request ? koboToNairaText(request.requested_kobo) : '')
  const approvedKobo = nairaTextToKobo(text)
  const amountError =
    !request || approvedKobo === null || approvedKobo <= 0
      ? 'Enter an amount above zero, with at most two decimals.'
      : approvedKobo > request.requested_kobo
        ? 'You cannot approve more than was requested.'
        : null

  function go(next: Step) {
    setPin('')
    setNewPin('')
    setRepeatPin('')
    setPassword('')
    setError(null)
    setStep(next)
  }

  function sendApproval() {
    if (!request || amountError || approvedKobo === null || sending.current) return
    if (!/^\d{4}$/.test(pin)) return setError('Enter your 4-digit payout PIN.')
    setError(null)
    sending.current = true
    approve.mutate(
      { id: request.id, approvedKobo, note: note.trim() || null, pin },
      {
        onSuccess: onClose,
        onError: (e) => {
          setPin('')
          setError(e.message)
        },
        onSettled: () => {
          sending.current = false
        },
      },
    )
  }

  function sendRejection() {
    if (!request || note.trim().length < 3 || sending.current) return
    setError(null)
    sending.current = true
    reject.mutate(
      { id: request.id, note: note.trim() },
      {
        onSuccess: onClose,
        onError: (e) => setError(e.message),
        onSettled: () => {
          sending.current = false
        },
      },
    )
  }

  function savePin() {
    if (!/^\d{4}$/.test(newPin) || !password) return setError('Enter a 4-digit PIN and your account password.')
    if (newPin !== repeatPin) return setError('The two PINs do not match.')
    setError(null)
    setPinMutation.mutate(
      { pin: newPin, currentPassword: password },
      {
        onSuccess: () => {
          setNewPin('')
          setRepeatPin('')
          setPassword('')
        },
        onError: (e) => setError(e.message),
      },
    )
  }

  const closeButton = (
    <Button variant="outline" className="min-h-11" onClick={onClose}>
      Close
    </Button>
  )
  const backButton = (
    <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => go('review')}>
      Back
    </Button>
  )

  let footer: ReactNode = closeButton
  if (request && current === 'reject') {
    footer = (
      <>
        {backButton}
        <Button type="submit" form={formId} variant="destructive" className="min-h-11" disabled={busy || note.trim().length < 3}>
          {reject.isPending ? 'Rejecting…' : 'Reject request'}
        </Button>
      </>
    )
  } else if (request && current === 'confirm') {
    footer = (
      <>
        {backButton}
        {needsPin ? (
          <Button type="submit" form={formId} className="min-h-11" disabled={busy}>
            {setPinMutation.isPending ? 'Saving…' : 'Save PIN'}
          </Button>
        ) : (
          <Button type="submit" form={formId} className="min-h-11" disabled={busy || !pinStatus.data || pin.length !== 4 || !!amountError}>
            {approve.isPending ? 'Sending…' : `Send ${formatNaira(approvedKobo)}`}
          </Button>
        )}
      </>
    )
  } else if (pending) {
    footer = (
      <>
        {closeButton}
        <Button
          variant="outline"
          className="min-h-11 text-destructive"
          onClick={() => (note.trim().length < 3 ? setError('A reason is required to reject. The requester sees it.') : go('reject'))}
        >
          Reject
        </Button>
        <Button className="min-h-11" onClick={() => (amountError ? setError(amountError) : go('confirm'))}>
          Review approval
        </Button>
      </>
    )
  } else if (request?.status === 'PROCESSING') {
    footer = (
      <>
        {closeButton}
        <Button className="min-h-11" disabled={refresh.isPending} onClick={() => refresh.mutate(request.id)}>
          {refresh.isPending ? 'Checking…' : 'Check status'}
        </Button>
      </>
    )
  }

  const title =
    current === 'confirm' ? (needsPin ? 'Set up your payout PIN' : 'Confirm payout') : current === 'reject' ? 'Reject request' : `Payout request ${id ? payoutRef(id) : ''}`
  const destination = request ? destinationOf(request) : null
  // The generated types predate `actor_name`, which the admin endpoint does send.
  const events: (PayoutEvent & { actor_name?: string | null })[] = request?.events ?? []
  const stamp = request ? payoutStamp(request) : null

  return (
    <ResponsiveDialog
      open={id !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
      title={title}
      description={current === 'review' ? 'Check the amount and destination. Every decision is recorded.' : undefined}
      footer={footer}
    >
      {isLoading && <Skeleton className="h-64 w-full" />}
      {isError && !request && <InlineError message="Could not load this request." onRetry={() => void refetch()} />}

      {request && destination && current === 'review' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold">{request.owner_name ?? '—'}</p>
              <p className="text-xs capitalize text-muted-foreground">{request.owner_type}</p>
            </div>
            <StatusPill tone={STATUS_TONE[request.status]} dot>
              {STATUS_LABEL[request.status] ?? request.status}
            </StatusPill>
          </div>
          <dl>
            <Fact label="Requested">{formatNaira(request.requested_kobo)}</Fact>
            <Fact label="Approved">{formatNaira(request.approved_kobo)}</Fact>
            <Fact label="Still available in wallet">{formatNaira(request.owner_available_kobo)}</Fact>
            <Fact label="Lifetime earned">{formatNaira(request.owner_lifetime_earned_kobo)}</Fact>
            <Fact label="Account name">{destination.name}</Fact>
            <Fact label="Bank">{destination.bank}</Fact>
            <Fact label="Account number">{destination.account}</Fact>
            {request.decided_by_name && (
              <Fact label={request.status === 'REJECTED' ? 'Rejected by' : 'Approved by'}>
                {request.decided_by_name}
                {request.decided_at ? ` · ${formatDateTime(request.decided_at)}` : ''}
              </Fact>
            )}
            {stamp && (request.status === 'PAID' || request.status === 'PROCESSING') && (
              <Fact label={request.status === 'PAID' ? 'Paid to bank' : 'Sending since'}>{formatDateTime(stamp.at)}</Fact>
            )}
            {request.decision_note && <Fact label="Admin note">{request.decision_note}</Fact>}
          </dl>

          {request.status === 'PROCESSING' && (
            <Notice tone="blue">
              Sent to Paystack and waiting for the bank. If the money has already arrived, use Check status. It does not send again.
            </Notice>
          )}
          {request.status === 'FAILED' && <Notice tone="red">The transfer failed and the money went back to the wallet.</Notice>}

          {pending && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="approve-amount">Amount to send (₦)</Label>
                <Input
                  id="approve-amount"
                  className="h-11"
                  inputMode="decimal"
                  value={text}
                  aria-invalid={!!amountError}
                  onChange={(e) => {
                    setAmountText(e.target.value)
                    setError(null)
                  }}
                />
                <p className={amountError ? 'text-xs font-bold text-destructive' : 'text-xs text-muted-foreground'}>
                  {amountError ?? 'Approving less than requested returns the difference to their wallet.'}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="decision-note">Note (required to reject)</Label>
                <Textarea id="decision-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
              {error && (
                <p role="alert" className="text-sm font-bold text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}

          <div>
            <h3 className="mb-1 text-sm font-bold">Audit trail</h3>
            <ol>
              {events.map((e) => (
                <li key={e.id} className="flex justify-between gap-3 border-t border-border py-2 text-sm first:border-t-0">
                  <div className="min-w-0">
                    <p className="font-bold">{EVENT_LABEL[e.event] ?? e.event}</p>
                    <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {e.actor_name ?? <span className="capitalize">{e.actor_role}</span>}
                      {e.note ? ` · ${e.note}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {e.amount_kobo != null && <p className="tnum">{formatNaira(e.amount_kobo)}</p>}
                    <p className="text-xs text-muted-foreground">{formatDateTime(e.created_at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {request && destination && current !== 'review' && (
        <form
          id={formId}
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (current === 'reject') sendRejection()
            else if (needsPin) savePin()
            else sendApproval()
          }}
        >
          {current === 'reject' ? (
            <>
              <Notice tone="gold">
                The {formatNaira(request.requested_kobo)} returns to {request.owner_name ?? 'the requester'}'s wallet. They see your reason.
              </Notice>
              <dl>
                <Fact label="Requester">{request.owner_name ?? '—'}</Fact>
                <Fact label="Reason">{note.trim()}</Fact>
              </dl>
            </>
          ) : (
            <>
              <dl>
                <Fact label="Amount">
                  <span className="text-xl">{formatNaira(approvedKobo)}</span>
                </Fact>
                <Fact label="Recipient">{request.owner_name ?? '—'}</Fact>
                <Fact label="Account name">{destination.name}</Fact>
                <Fact label="Bank">{destination.bank}</Fact>
                <Fact label="Account number">{destination.account}</Fact>
              </dl>
              <Notice tone="gold">
                This sends real money and cannot be undone. The account shown was saved when the request was made; the transfer
                goes to the owner's currently saved account.
              </Notice>
              {pinStatus.isError && !pinStatus.data ? (
                <InlineError message="Could not check your payout PIN." onRetry={() => void pinStatus.refetch()} />
              ) : needsPin ? (
                <div className="space-y-3">
                  <p className="text-sm">Set a 4-digit payout PIN first. You enter it every time you approve a payout.</p>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-pin">New 4-digit PIN</Label>
                    <Input id="new-pin" className="h-11" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={newPin} onChange={(e) => setNewPin(onlyPin(e.target.value))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="repeat-pin">Repeat the PIN</Label>
                    <Input id="repeat-pin" className="h-11" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={repeatPin} onChange={(e) => setRepeatPin(onlyPin(e.target.value))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pin-password">Your account password</Label>
                    <Input id="pin-password" className="h-11" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="payout-pin">Your payout PIN</Label>
                  <Input id="payout-pin" className="h-11" type="password" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="••••" value={pin} onChange={(e) => setPin(onlyPin(e.target.value))} />
                </div>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive">
              {error}
            </p>
          )}
        </form>
      )}
    </ResponsiveDialog>
  )
}
