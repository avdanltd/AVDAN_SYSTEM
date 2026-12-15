'use client'

import { useRef, useState } from 'react'
import { Landmark } from 'lucide-react'
import { Button, ConfirmDialog, Input } from '@avdan/ui'

import { useBanks, usePayoutAccount, useSavePayoutAccount, useVerifyAccount } from '../hooks/use-profile'
import { FormSkeleton } from './account-form'
import { Field, NativeSelect, describedBy } from './field'
import { Notice } from '@/components/ui-vendor'

type Verification =
  | { state: 'none' }
  | { state: 'checking' }
  | { state: 'verified'; name: string; key: string }
  | { state: 'failed' }

/**
 * Payout account. The account name is looked up from the bank before anything can be saved, and the
 * lookup is redone after any change to the bank or number. Once saved only the last four digits show.
 */
export function BankForm() {
  const { data: existing, isLoading, isError, refetch } = usePayoutAccount()
  const banks = useBanks()
  const verify = useVerifyAccount()
  const save = useSavePayoutAccount()

  const [editing, setEditing] = useState(false)
  const [query, setQuery] = useState('')
  const [bankCode, setBankCode] = useState('')
  const [number, setNumber] = useState('')
  const [verification, setVerification] = useState<Verification>({ state: 'none' })
  const [touched, setTouched] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  // Identifies the latest lookup so a slow earlier answer can never verify details that have changed.
  const lookupId = useRef(0)

  const key = `${bankCode}:${number}`
  const numberValid = /^\d{10}$/.test(number)
  const numberError = touched && !numberValid ? 'Enter ten digits.' : undefined
  const bankError = touched && !bankCode ? 'Select a bank.' : undefined
  const dirty = bankCode !== '' || number !== ''

  function invalidate() {
    lookupId.current += 1
    setVerification({ state: 'none' })
  }

  function startEdit() {
    setEditing(true)
    setTouched(false)
    invalidate()
  }

  function close() {
    setEditing(false)
    setQuery('')
    setBankCode('')
    setNumber('')
    setTouched(false)
    setDiscardOpen(false)
    invalidate()
    save.reset()
  }

  function runVerify() {
    setTouched(true)
    if (!bankCode || !numberValid) return
    const id = ++lookupId.current
    const snapshot = key
    setVerification({ state: 'checking' })
    verify.mutate(
      { bank_code: bankCode, account_number: number },
      {
        onSuccess: (res) => {
          if (id === lookupId.current) setVerification({ state: 'verified', name: res.account_name, key: snapshot })
        },
        onError: () => {
          if (id === lookupId.current) setVerification({ state: 'failed' })
        },
      },
    )
  }

  function runSave() {
    if (verification.state !== 'verified' || verification.key !== key) return
    const bank = banks.data?.find((b) => b.code === bankCode)
    save.mutate(
      { account_number: number, bank_code: bankCode, bank_name: bank?.name ?? bankCode, account_name: verification.name },
      { onSuccess: close },
    )
  }

  if (isLoading) return <FormSkeleton rows={2} />
  if (isError && !existing) {
    return (
      <Notice tone="red" urgent action={<Button variant="outline" className="min-h-11" onClick={() => void refetch()}>Retry</Button>}>
        We could not load your payout account.
      </Notice>
    )
  }

  const filtered = (banks.data ?? []).filter(
    (b) => b.code === bankCode || b.name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const verified = verification.state === 'verified' && verification.key === key

  return (
    <div className="space-y-4">
      {existing?.has_payout_account && (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4">
          <Landmark className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-foreground">
              {existing.bank_name} · ****{existing.account_number?.slice(-4)}
            </p>
            <p className="truncate text-sm text-muted-foreground">{existing.account_name}</p>
          </div>
          <span className="rounded-full bg-success-muted px-2.5 py-1 text-xs font-bold text-foreground">Verified</span>
        </div>
      )}

      {!editing ? (
        <Button type="button" variant={existing?.has_payout_account ? 'outline' : 'default'} className="min-h-11" onClick={startEdit}>
          {existing?.has_payout_account ? 'Change account' : 'Add bank account'}
        </Button>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            runSave()
          }}
        >
          <Notice tone="blue">Verify the account name before saving. Changing the bank or number means verifying again.</Notice>

          {banks.isError && (
            <Notice tone="red" urgent action={<Button type="button" variant="outline" className="min-h-11" onClick={() => void banks.refetch()}>Retry</Button>}>
              The bank list could not be loaded.
            </Notice>
          )}

          <Field id="bank-search" label="Search banks">
            <Input id="bank-search" className="min-h-11" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a bank name" />
          </Field>
          <Field id="bank-code" label="Bank" error={bankError}>
            <NativeSelect
              id="bank-code"
              value={bankCode}
              aria-invalid={!!bankError}
              aria-describedby={describedBy('bank-code', undefined, bankError)}
              disabled={banks.isLoading}
              onChange={(e) => {
                setBankCode(e.target.value)
                invalidate()
              }}
            >
              <option value="">{banks.isLoading ? 'Loading banks…' : 'Select your bank'}</option>
              {filtered.map((b) => (
                <option key={b.code} value={b.code}>{b.name}</option>
              ))}
            </NativeSelect>
            {query && filtered.length === 0 && <p className="text-sm text-muted-foreground">No banks match that search.</p>}
          </Field>
          <Field id="bank-number" label="Account number" hint="10 digits" error={numberError}>
            <Input
              id="bank-number"
              className="min-h-11"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              placeholder="0123456789"
              value={number}
              aria-invalid={!!numberError}
              aria-describedby={describedBy('bank-number', 'h', numberError)}
              onChange={(e) => {
                setNumber(e.target.value.replace(/\D/g, ''))
                invalidate()
              }}
            />
          </Field>

          <div aria-live="polite" className="space-y-3">
            {verification.state === 'checking' && <Notice tone="blue">Checking account…</Notice>}
            {verified && <Notice tone="green">Verified · {verification.name}</Notice>}
            {verification.state === 'failed' && (
              <Notice tone="red" urgent>Unable to verify. Check the bank and account number, then try again.</Notice>
            )}
            {save.isError && <Notice tone="red" urgent>The account could not be saved. {save.error.message}</Notice>}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" className="min-h-11" onClick={runVerify} disabled={verification.state === 'checking'}>
              {verification.state === 'checking' ? 'Verifying…' : 'Verify account'}
            </Button>
            <Button type="submit" className="min-h-11" disabled={!verified || save.isPending}>
              {save.isPending ? 'Saving…' : 'Save account'}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" disabled={save.isPending} onClick={() => (dirty ? setDiscardOpen(true) : close())}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard bank details?"
        description="You have entered bank details that are not saved. Discarding clears them and keeps your current payout account."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={close}
      />
    </div>
  )
}
