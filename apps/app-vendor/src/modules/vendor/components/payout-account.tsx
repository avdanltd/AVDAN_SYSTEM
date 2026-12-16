import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { ActionBar, Btn, Box, Field, Icon, LinkBtn, Notice, Txt, useDesign } from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'
import { useBanks, usePayoutAccount, useSavePayoutAccount, useVerifyAccount } from '../hooks/use-vendor'
import type { Bank } from '../types'
import { useDiscardGuard } from './discard-guard'
import { ErrorBlock, LoadingBlocks, PickerModal, ProfileFrame, maskAccount } from './profile-kit'

/**
 * Payout account setup, verify-before-save: the vendor picks a bank and types an account number,
 * the server resolves it to the real account name, and only after that name is shown can it be
 * saved. A wrong digit sends money to a stranger, so the verified name is the point of the
 * screen, not friction. The full number lives only in this form's state and is never logged;
 * saved numbers are shown masked.
 */
export function PayoutAccount() {
  const { t } = useDesign()
  const router = useRouter()
  const online = useOnline()

  const existingQ = usePayoutAccount()
  const existing = existingQ.data
  const banksQ = useBanks()
  const verify = useVerifyAccount()

  const [bank, setBank] = useState<Bank | null>(null)
  const [accountNumber, setAccountNumber] = useState('')
  const [resolvedName, setResolvedName] = useState<string | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  const dirty = !!bank || accountNumber.length > 0
  const { sheet, leave } = useDiscardGuard(dirty, 'this payout account')
  const save = useSavePayoutAccount(() => {
    setAccountNumber('')
    leave()
  })

  const bankOptions = useMemo(() => (banksQ.data ?? []).map((b) => ({ key: b.code, label: b.name })), [banksQ.data])
  const numberValid = /^\d{10}$/.test(accountNumber)
  const canVerify = !!bank && numberValid && !verify.isPending && online

  const handleVerify = () => {
    if (!bank) return
    setResolvedName(null)
    setVerifyError(null)
    verify.mutate(
      { accountNumber, bankCode: bank.code },
      {
        onSuccess: (r) => setResolvedName(r.account_name),
        onError: (e: Error) => setVerifyError(e.message || 'We could not match that account number to the bank.'),
      },
    )
  }

  const handleSave = () => {
    if (!bank || !resolvedName) return
    save.mutate({
      account_number: accountNumber,
      bank_code: bank.code,
      bank_name: bank.name,
      account_name: resolvedName,
    })
  }

  // Changing either input invalidates a previously resolved name, otherwise a vendor could
  // confirm one account and save a different number.
  const onChangeNumber = (v: string) => {
    setAccountNumber(v.replace(/\D/g, '').slice(0, 10))
    setResolvedName(null)
    setVerifyError(null)
  }

  if (existingQ.isLoading) {
    return (
      <ProfileFrame title="Payout account">
        <LoadingBlocks rows={[84, 240]} />
      </ProfileFrame>
    )
  }
  if (existingQ.isError && !existing) {
    return (
      <ProfileFrame title="Payout account">
        <ErrorBlock title="Couldn’t load your payout account" onRetry={() => void existingQ.refetch()} />
      </ProfileFrame>
    )
  }

  const verified = !!resolvedName

  return (
    <ProfileFrame
      title="Payout account"
      footer={
        <ActionBar>
          {verified ? (
            <Btn
              label="Save payout account"
              busy={save.isPending}
              busyLabel="Saving"
              disabled={!online}
              onPress={handleSave}
            />
          ) : (
            <Btn
              label="Verify account"
              busy={verify.isPending}
              busyLabel="Verifying with your bank"
              disabled={!canVerify}
              onPress={handleVerify}
            />
          )}
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Cancel" size={15} onPress={() => router.back()} />
          </View>
        </ActionBar>
      }
    >
      {existing?.has_payout_account ? (
        <Box style={{ gap: 6 }}>
          <View style={styles.row}>
            <Icon name="verified" size={19} color={t.green} />
            <Txt bold>Payout account linked</Txt>
          </View>
          <Txt bold>{existing.account_name}</Txt>
          <Txt color="muted">
            {existing.bank_name} · {maskAccount(existing.account_number)}
          </Txt>
          <Txt variant="caption" color="muted">Fill the form below to replace it.</Txt>
        </Box>
      ) : (
        <Notice tone="warn" icon="info">
          No payout account yet. Your earnings stay in escrow until a verified bank account is on file.
        </Notice>
      )}

      <Box style={{ gap: 14 }}>
        <View style={{ gap: 7 }}>
          <Txt bold style={{ fontSize: 14 }}>Bank</Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Bank: ${bank?.name ?? 'not chosen'}`}
            disabled={banksQ.isLoading}
            onPress={() => setPickerOpen(true)}
            style={[styles.select, { borderColor: t.line, backgroundColor: t.bg }]}
          >
            <Icon name="store" size={19} color={t.muted} />
            <Txt color={bank ? 'ink' : 'muted'} style={{ flex: 1 }} numberOfLines={1}>
              {banksQ.isLoading ? 'Loading banks…' : (bank?.name ?? 'Choose your bank')}
            </Txt>
            <Icon name="down" size={18} color={t.muted} />
          </Pressable>
          {banksQ.isError ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Txt color="red" variant="small">We could not load the bank list.</Txt>
              <LinkBtn label="Reload banks" onPress={() => void banksQ.refetch()} />
            </View>
          ) : null}
        </View>

        <Field
          label="Account number"
          value={accountNumber}
          onChangeText={onChangeNumber}
          keyboardType="number-pad"
          maxLength={10}
          placeholder="10-digit account number"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
        />
        <Txt variant="caption" color={numberValid ? 'green' : 'muted'}>{accountNumber.length}/10 digits</Txt>

        {verify.isPending ? (
          <Notice tone="info" icon="refresh">Checking this account with your bank…</Notice>
        ) : verified ? (
          <Notice tone="ok" icon="check">
            Account name verified: {resolvedName}. Check it is yours before saving.
          </Notice>
        ) : verifyError ? (
          <Notice tone="danger" icon="info">{verifyError}</Notice>
        ) : null}

        <Txt variant="caption" color="muted">
          We check the account name with your bank before saving. Only a verified account can receive payouts.
        </Txt>
      </Box>

      <PickerModal
        visible={pickerOpen}
        title="Choose your bank"
        options={bankOptions}
        selected={bank?.code}
        loading={banksQ.isLoading}
        searchPlaceholder="Search banks"
        emptyText="No bank matches that search."
        onClose={() => setPickerOpen(false)}
        onSelect={(code) => {
          const found = (banksQ.data ?? []).find((b) => b.code === code) ?? null
          setBank(found)
          setResolvedName(null)
          setVerifyError(null)
          setPickerOpen(false)
        }}
      />
      {sheet}
    </ProfileFrame>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, minHeight: 48, paddingHorizontal: 13 },
})
