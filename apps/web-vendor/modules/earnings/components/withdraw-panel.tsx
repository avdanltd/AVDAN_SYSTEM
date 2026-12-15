'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Landmark } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  Input,
  Label,
} from '@avdan/ui'
import type { WalletSummary } from '@avdan/types'

import { ROUTES } from '@/config/routes'
import { profileService } from '@/modules/profile/services/profile.service'
import { PAYOUT_NOT_CONFIGURED } from '../constants'
import { useRequestWithdrawal } from '../hooks/use-wallet'
import { errorCode, isUnknownOutcome } from '../lib/money'
import { Notice, ResponsiveDialog, formatNaira, nairaTextToKobo } from '@/components/ui-vendor'

/** Pure so the states in the design (empty, below minimum, too small, too high) are testable. */
export function validateAmount(input: string, availableKobo: number, minKobo: number): string | null {
  if (input.trim() === '') return 'Enter an amount.'
  const kobo = nairaTextToKobo(input)
  if (kobo === null) return 'Enter an amount in naira with up to two decimal places.'
  if (kobo < minKobo) return `Enter at least ${formatNaira(minKobo)}.`
  if (kobo > availableKobo) return `You can withdraw up to ${formatNaira(availableKobo)}.`
  return null
}

export function WithdrawPanel({ summary, loading }: { summary?: WalletSummary; loading: boolean }) {
  const [open, setOpen] = useState(false)
  const available = summary?.available_kobo ?? 0
  const min = summary?.min_withdrawal_kobo ?? 0
  const hasAccount = summary?.has_payout_account ?? true
  const requested = summary?.requested_kobo ?? 0

  let message = 'Request any amount up to your available balance. AVDAN reviews each request before sending it to your bank.'
  if (summary && !hasAccount) message = 'Add and verify a payout account to receive your earnings.'
  else if (summary && available < min) message = `You need at least ${formatNaira(min)} available to withdraw.`

  return (
    <Card className="shadow-card">
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Withdraw funds</h2>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
          {summary && hasAccount && requested > 0 && (
            <p className="mt-1 text-sm font-medium text-foreground">
              {formatNaira(requested)} is waiting for approval or on its way to your bank.
            </p>
          )}
        </div>
        {summary && !hasAccount ? (
          <Button asChild className="min-h-11 shrink-0">
            <Link href={`${ROUTES.profile}?section=payout`}>Set up payout account</Link>
          </Button>
        ) : (
          <Button className="min-h-11 shrink-0" onClick={() => setOpen(true)} disabled={loading || !summary || available < min}>
            Request withdrawal
          </Button>
        )}
      </CardContent>
      {summary && (
        <WithdrawDialog open={open} onOpenChange={setOpen} availableKobo={available} minKobo={min} />
      )}
    </Card>
  )
}

function WithdrawDialog({
  open,
  onOpenChange,
  availableKobo,
  minKobo,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  availableKobo: number
  minKobo: number
}) {
  const withdraw = useRequestWithdrawal()
  const [amount, setAmount] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ kind: 'unknown' | 'notConfigured' | 'rejected'; message: string } | null>(null)
  // A synchronous lock: two quick taps must never send two requests.
  const inFlight = useRef(false)

  const { data: account } = useQuery({
    queryKey: ['payout-account'],
    queryFn: profileService.getPayoutAccount,
    enabled: open,
  })

  const reset = (next: boolean) => {
    if (!next && withdraw.isPending) return
    if (next) {
      setAmount('')
      setFieldError(null)
      setFailure(null)
    }
    onOpenChange(next)
  }

  const blockedUntilChecked = failure?.kind === 'unknown'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (inFlight.current || withdraw.isPending) return
    const problem = validateAmount(amount, availableKobo, minKobo)
    setFieldError(problem)
    if (problem) return
    const kobo = nairaTextToKobo(amount)
    if (kobo === null) return
    inFlight.current = true
    setFailure(null)
    try {
      await withdraw.mutateAsync(kobo)
      onOpenChange(false)
    } catch (err) {
      if (errorCode(err) === PAYOUT_NOT_CONFIGURED) {
        setFailure({ kind: 'notConfigured', message: 'Your payout account is not set up yet.' })
      } else if (isUnknownOutcome(err)) {
        // No answer came back, so the request may or may not exist. Do not let a retry double it:
        // the lists refetch (onSettled) and the vendor is told to check them first.
        setFailure({
          kind: 'unknown',
          message: 'We could not confirm that your request was sent. Check Withdrawal requests below before trying again.',
        })
      } else {
        setFailure({ kind: 'rejected', message: err instanceof Error ? err.message : 'Could not submit your request.' })
      }
    } finally {
      inFlight.current = false
    }
  }

  const last4 = account?.account_number?.slice(-4)

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={reset}
      title="Request withdrawal"
      description="AVDAN reviews the request before transferring the approved amount to your bank."
      footer={
        <>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => reset(false)} disabled={withdraw.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="withdraw-form" className="min-h-11" disabled={withdraw.isPending || blockedUntilChecked}>
            {withdraw.isPending ? 'Sending…' : 'Submit request'}
          </Button>
        </>
      }
    >
      <form id="withdraw-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="rounded-xl bg-muted/60 p-4">
          <p className="text-xs font-medium text-muted-foreground">Available balance</p>
          <p className="tnum text-2xl font-bold text-foreground">{formatNaira(availableKobo)}</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="withdraw-amount">Amount (₦)</Label>
          <Input
            id="withdraw-amount"
            inputMode="decimal"
            autoComplete="off"
            className="min-h-11"
            placeholder={`Minimum ${formatNaira(minKobo)}`}
            value={amount}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? 'withdraw-amount-error' : undefined}
            onChange={(e) => {
              setAmount(e.target.value)
              if (fieldError) setFieldError(null)
            }}
            disabled={withdraw.isPending}
            autoFocus
          />
          {fieldError && (
            <p id="withdraw-amount-error" className="text-sm text-destructive">
              {fieldError}
            </p>
          )}
        </div>

        {account?.has_payout_account && (
          <div className="flex items-center gap-3 rounded-xl border border-border p-3">
            <Landmark className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 text-sm">
              <p className="font-bold text-foreground">
                {account.bank_name} · ****{last4}
              </p>
              <p className="truncate text-muted-foreground">{account.account_name}</p>
            </div>
          </div>
        )}

        {failure && (
          <Notice
            tone="red"
            urgent
            action={
              failure.kind === 'notConfigured' ? (
                <Button asChild size="sm" variant="outline" className="min-h-11">
                  <Link href={`${ROUTES.profile}?section=payout`}>Open Profile</Link>
                </Button>
              ) : undefined
            }
          >
            {failure.message}
          </Notice>
        )}
      </form>
    </ResponsiveDialog>
  )
}
