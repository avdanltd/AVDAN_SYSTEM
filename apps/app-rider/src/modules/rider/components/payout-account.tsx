import { useMemo, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Box, Btn, Bubble, EmptyBlock, Field, Icon, Notice, Pill, SquareBtn, Txt, useDesign, useNetworkStatus,
} from '@avdan/mobile'

import { ErrorCard, LoadingBlocks, ScreenFrame } from '@/components/screen-frame'
import { useBanks, usePayoutAccount, useSavePayoutAccount, useVerifyAccount } from '../hooks/use-payout'
import type { Bank, PayoutAccount as Account } from '../types'

/**
 * Payout account setup, verify-before-save: the rider picks a bank and types an account number,
 * the server resolves it to the real account name, and only after that name is shown can it be
 * saved. A wrong digit sends money to a stranger, so the verified name is the point of the screen.
 */
export function PayoutAccount() {
  const existing = usePayoutAccount()
  const [editing, setEditing] = useState(false)

  return (
    <ScreenFrame title="Payout account">
      {existing.isLoading ? (
        <LoadingBlocks />
      ) : !existing.data ? (
        <ErrorCard onRetry={() => void existing.refetch()} />
      ) : existing.data.has_payout_account && !editing ? (
        <Saved account={existing.data} onUpdate={() => setEditing(true)} />
      ) : (
        <Form hasAccount={existing.data.has_payout_account} onDone={() => setEditing(false)} />
      )}
      <Notice tone="info" icon="shield">Secure payouts. Money is only ever sent to the verified account name.</Notice>
    </ScreenFrame>
  )
}

function Saved({ account, onUpdate }: { account: Account; onUpdate: () => void }) {
  const { t } = useDesign()
  return (
    <Box style={{ gap: 10 }}>
      <View style={styles.row}>
        <View style={[styles.bankIcon, { backgroundColor: t.greenbg }]}>
          <Icon name="bank" size={20} color={t.green} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color="muted">Verified payout account</Txt>
          <Txt variant="title">{account.bank_name ?? 'Bank'}</Txt>
        </View>
        <Pill label="Verified" tone="ok" icon="check" />
      </View>
      <View style={[styles.fact, { borderBottomColor: t.line }]}>
        <Txt variant="small" color="muted">Account number</Txt>
        <Txt bold>{account.account_number ? `••••••${account.account_number.slice(-4)}` : '—'}</Txt>
      </View>
      <View style={[styles.fact, { borderBottomColor: t.line }]}>
        <Txt variant="small" color="muted">Account name</Txt>
        <Txt bold style={{ flexShrink: 1, textAlign: 'right' }}>{account.account_name ?? '—'}</Txt>
      </View>
      <Btn label="Update account" variant="secondary" onPress={onUpdate} />
    </Box>
  )
}

function Form({ hasAccount, onDone }: { hasAccount: boolean; onDone: () => void }) {
  const { t } = useDesign()
  const online = useNetworkStatus()
  const banks = useBanks()
  const verify = useVerifyAccount()
  const save = useSavePayoutAccount(onDone)
  const [bank, setBank] = useState<Bank | null>(null)
  const [accountNumber, setAccountNumber] = useState('')
  const [resolvedName, setResolvedName] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  const numberValid = /^\d{10}$/.test(accountNumber)

  // Changing either input invalidates a resolved name, otherwise the rider could confirm one
  // account and save a different number.
  const invalidate = () => {
    setResolvedName(null)
    verify.reset()
    save.reset()
  }

  const handleVerify = () => {
    if (!bank) return
    invalidate()
    verify.mutate(
      { accountNumber, bankCode: bank.code },
      { onSuccess: (r) => setResolvedName(r.account_name) },
    )
  }

  const handleSave = () => {
    if (!bank || !resolvedName) return
    save.mutate({ account_number: accountNumber, bank_code: bank.code, bank_name: bank.name, account_name: resolvedName })
  }

  const problem = save.error?.message ?? verify.error?.message

  return (
    <>
      {!hasAccount ? (
        <Notice tone="warn" icon="bank">Set up your payout account. A verified bank account is required before you can withdraw earnings.</Notice>
      ) : null}
      {problem ? <Notice tone="danger" icon="alert">{problem}</Notice> : null}
      <Box style={{ gap: 12 }}>
        <Txt variant="title" accessibilityRole="header">Bank details</Txt>
        <View style={{ gap: 7 }}>
          <Txt bold style={{ fontSize: 14 }}>Bank</Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Bank: ${bank?.name ?? 'not chosen'}`}
            onPress={() => setPicking(true)}
            style={[styles.select, { borderColor: t.line }]}
          >
            <Txt color={bank ? 'ink' : 'muted'} numberOfLines={1} style={{ flex: 1 }}>{bank?.name ?? 'Choose bank'}</Txt>
            <Icon name="down" size={18} color={t.ink} />
          </Pressable>
        </View>
        <Field
          label="Account number"
          value={accountNumber}
          onChangeText={(v) => { setAccountNumber(v.replace(/\D/g, '').slice(0, 10)); invalidate() }}
          keyboardType="number-pad"
          maxLength={10}
          placeholder="10-digit account number"
          autoComplete="off"
        />
        <Txt variant="caption" color="muted">{accountNumber.length}/10 digits</Txt>
        {resolvedName && bank ? (
          <Notice tone="ok" icon="check">{`Account verified: ${resolvedName} · ${bank.name}`}</Notice>
        ) : null}
        {resolvedName ? (
          <Btn label="Save payout account" busy={save.isPending} busyLabel="Saving…" disabled={!online} onPress={handleSave} />
        ) : (
          <Btn label="Verify account" busy={verify.isPending} busyLabel="Verifying…" disabled={!bank || !numberValid || !online} onPress={handleVerify} />
        )}
        {hasAccount ? <Btn label="Cancel" variant="secondary" onPress={onDone} /> : null}
      </Box>
      <BankPicker
        visible={picking}
        banks={banks.data}
        loading={banks.isLoading}
        selected={bank?.code}
        onRetry={() => void banks.refetch()}
        onClose={() => setPicking(false)}
        onPick={(b) => {
          setBank(b)
          invalidate()
          setPicking(false)
        }}
      />
    </>
  )
}

/** A bottom sheet of its own because Nigeria's bank list is long enough to need a virtual list. */
function BankPicker({ visible, banks, loading, selected, onPick, onClose, onRetry }: {
  visible: boolean
  banks: Bank[] | undefined
  loading: boolean
  selected: string | undefined
  onPick: (b: Bank) => void
  onClose: () => void
  onRetry: () => void
}) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? (banks ?? []).filter((b) => b.name.toLowerCase().includes(q)) : (banks ?? [])
  }, [banks, query])
  const close = () => {
    setQuery('')
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={[styles.scrim, { paddingTop: insets.top + 8 }]}>
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.row}>
            <Txt variant="section" accessibilityRole="header" style={{ flex: 1 }}>Choose your bank</Txt>
            <SquareBtn icon="x" label="Close" onPress={close} />
          </View>
          <Field label="Search banks" value={query} onChangeText={setQuery} placeholder="Search by bank name" autoCorrect={false} />
          {loading ? (
            <LoadingBlocks />
          ) : !banks ? (
            <ErrorCard title="Could not load banks" onRetry={onRetry} />
          ) : (
            <FlatList
              data={shown}
              keyExtractor={(b) => b.code}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: selected === item.code }}
                  onPress={() => { setQuery(''); onPick(item) }}
                  style={[styles.bankRow, { borderBottomColor: t.line }]}
                >
                  <Bubble icon="bank" tone="soft" />
                  <Txt bold style={{ flex: 1 }}>{item.name}</Txt>
                  <Icon name={selected === item.code ? 'check' : 'right'} size={16} color={selected === item.code ? t.blue : t.muted} />
                </Pressable>
              )}
              ListEmptyComponent={<EmptyBlock icon="search" title="No banks found" text="Try a different bank name." />}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bankIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 46, borderBottomWidth: 1 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, minHeight: 48, paddingHorizontal: 13 },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,9,30,0.45)' },
  sheet: { flex: 1, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 14, paddingHorizontal: 18, gap: 10 },
  bankRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1 },
})
