import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  Box, Btn, Chip, Divider, Field, Icon, LinkBtn, Money, NetworkBanner, Notice, Pill, Sheet, ShimmerBlock, Txt,
  formatDateTime, formatKobo, nairaToKobo, useDesign, useNetworkStatus, type DesignTone,
} from '@avdan/mobile'
import {
  DEFAULT_WALLET_RANGE, WALLET_RANGE_LABELS, payoutStamp,
  type PayoutRequest, type WalletEntry, type WalletRangePreset, type WalletRangeValue,
} from '@avdan/types'

import { ErrorCard, LoadingBlocks, ScreenFrame } from '@/components/screen-frame'
import { useRequestWithdrawal, useWallet, useWalletExport } from '../hooks/use-earnings'
import { usePayoutAccount } from '../hooks/use-payout'

const REQUEST_STATUS: Record<string, { label: string; tone: DesignTone }> = {
  REQUESTED: { label: 'Requested', tone: 'warn' },
  PROCESSING: { label: 'Sending to bank', tone: 'info' },
  PAID: { label: 'Paid', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  FAILED: { label: 'Transfer failed', tone: 'danger' },
}

const ENTRY_LABEL: Record<string, string> = {
  ORDER_CREDIT: 'Delivery earnings',
  WITHDRAWAL_HOLD: 'Withdrawal requested',
  WITHDRAWAL_RELEASE: 'Returned to available',
  WITHDRAWAL_REVERSAL: 'Transfer failed, returned',
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const isDate = (s: string) => DATE_RE.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime())

export function Earnings() {
  const router = useRouter()
  const { t } = useDesign()
  const online = useNetworkStatus()
  const [range, setRange] = useState<WalletRangeValue>(DEFAULT_WALLET_RANGE)
  // A half-typed date is not a filter: only complete dates reach the server.
  const applied = {
    ...range,
    customFrom: isDate(range.customFrom) ? range.customFrom : '',
    customTo: isDate(range.customTo) ? range.customTo : '',
  }
  const { summary, entries, requests, refetchAll } = useWallet(applied)
  const exportCsv = useWalletExport(applied)
  const data = summary.data

  const requestRows = requests.data?.pages.flatMap((p) => p.items) ?? []
  const entryRows = entries.data?.pages.flatMap((p) => p.items) ?? []
  const period = range.preset !== 'all' ? (data?.period ?? null) : null
  const { customFrom: from, customTo: to } = range
  const dateError =
    range.preset !== 'custom'
      ? null
      : (from && !isDate(from)) || (to && !isDate(to))
        ? 'Use the format YYYY-MM-DD, for example 2026-01-31.'
        : from && to && from > to
          ? 'The start date must be before the end date.'
          : null

  const tiles = [
    { label: 'Ongoing', value: (period ?? data)?.ongoing_kobo ?? 0, note: 'Assigned deliveries' },
    {
      label: 'Clearing',
      value: period ? period.clearing_kobo : (data?.clearing_kobo ?? 0) + (data?.on_hold_kobo ?? 0),
      note: '48-hour dispute window',
    },
    { label: 'Requested', value: (period ?? data)?.requested_kobo ?? 0, note: 'Awaiting payout' },
    { label: 'Paid out', value: (period ?? data)?.paid_out_kobo ?? 0, note: 'Total paid' },
  ]

  return (
    <ScreenFrame title="Earnings" onRefresh={refetchAll} refreshing={summary.isRefetching}>
      <NetworkBanner lastSuccessAt={summary.dataUpdatedAt || null} failed={summary.isError} onRetry={refetchAll} />
      {!data && summary.isError ? (
        <ErrorCard onRetry={refetchAll} />
      ) : !data ? (
        <LoadingBlocks />
      ) : (
        <>
          <View style={styles.hero}>
            <View style={styles.between}>
              <Txt variant="small" style={{ color: '#dbe7ff' }}>Available to withdraw</Txt>
              <View style={styles.heroIcon}>
                <Icon name="wallet" size={20} color="#114cc8" />
              </View>
            </View>
            <Txt color="white" bold style={{ fontSize: 34, lineHeight: 40 }}>{formatKobo(data.available_kobo)}</Txt>
            <Txt variant="small" style={{ color: '#dbe7ff' }}>Cleared earnings ready for withdrawal.</Txt>
          </View>

          <View style={styles.tiles}>
            {tiles.map((tile) => (
              <View key={tile.label} style={[styles.tile, { backgroundColor: t.soft, borderColor: t.line }]}>
                <Txt variant="caption" color="muted">{tile.label}</Txt>
                <Money label={formatKobo(tile.value)} size={19} />
                <Txt variant="caption" color="muted">{tile.note}</Txt>
              </View>
            ))}
          </View>
          {period ? (
            <Txt variant="caption" color="muted">
              Showing {range.preset === 'custom' ? 'your chosen dates' : WALLET_RANGE_LABELS[range.preset].toLowerCase()}: net available movement {formatKobo(period.available_kobo)}. Withdrawals use your all-time balance.
            </Txt>
          ) : null}

          <Withdraw
            available={data.available_kobo}
            min={data.min_withdrawal_kobo}
            hasAccount={data.has_payout_account}
            online={online}
            onSetup={() => router.push('/profile/payout')}
          />

          <View style={styles.between}>
            <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19 }}>Wallet activity</Txt>
            <LinkBtn
              label={exportCsv.isPending ? 'Preparing…' : 'CSV'}
              iconRight="downfile"
              onPress={() => { if (!exportCsv.isPending && !dateError) exportCsv.mutate() }}
            />
          </View>
          <View style={styles.chips}>
            {(Object.keys(WALLET_RANGE_LABELS) as WalletRangePreset[]).map((preset) => (
              <Chip key={preset} label={WALLET_RANGE_LABELS[preset]} selected={range.preset === preset} onPress={() => setRange({ ...range, preset })} />
            ))}
          </View>
          {range.preset === 'custom' ? (
            <>
              <View style={styles.dates}>
                {(['customFrom', 'customTo'] as const).map((key) => (
                  <View key={key} style={{ flex: 1 }}>
                    <Field
                      label={key === 'customFrom' ? 'From' : 'To'}
                      value={range[key]}
                      onChangeText={(v) => setRange({ ...range, [key]: v.trim() })}
                      placeholder="YYYY-MM-DD"
                      maxLength={10}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                ))}
              </View>
              {dateError ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">{dateError}</Txt> : null}
            </>
          ) : null}

          <History
            title="Withdrawal requests"
            loading={requests.isLoading}
            failed={requests.isError && requestRows.length === 0}
            empty="No withdrawal requests yet."
            rows={requestRows.map((r) => <RequestRow key={r.id} r={r} />)}
            more={requests.hasNextPage}
            loadingMore={requests.isFetchingNextPage}
            onMore={() => void requests.fetchNextPage()}
          />
          <History
            title="Activity"
            loading={entries.isLoading}
            failed={entries.isError && entryRows.length === 0}
            empty="No activity in this period."
            rows={entryRows.map((e) => <EntryRow key={e.id} e={e} />)}
            more={entries.hasNextPage}
            loadingMore={entries.isFetchingNextPage}
            onMore={() => void entries.fetchNextPage()}
          />
        </>
      )}
    </ScreenFrame>
  )
}

/** Amount, then a confirmation naming the account. The server has the last word on both. */
function Withdraw({ available, min, hasAccount, online, onSetup }: { available: number; min: number; hasAccount: boolean; online: boolean; onSetup: () => void }) {
  const account = usePayoutAccount()
  const withdraw = useRequestWithdrawal()
  const [amount, setAmount] = useState('')
  const [confirming, setConfirming] = useState(false)

  const kobo = nairaToKobo(amount)
  const problem = !amount
    ? null
    : kobo == null || kobo <= 0
      ? 'Enter an amount in naira, for example 5000.'
      : kobo < min
        ? `Minimum withdrawal is ${formatKobo(min)}.`
        : kobo > available
          ? 'That is more than your available balance.'
          : null
  const ready = kobo != null && kobo > 0 && !problem && online

  const close = () => {
    if (withdraw.isPending) return
    setConfirming(false)
    withdraw.reset()
  }
  const submit = () => {
    if (kobo == null) return
    withdraw.mutate(kobo, {
      onSuccess: () => {
        setConfirming(false)
        setAmount('')
      },
    })
  }

  const bank = account.data?.bank_name ?? 'bank'
  const ending = account.data?.account_number?.slice(-4)

  return (
    <Box style={{ gap: 10 }}>
      <Txt variant="title" accessibilityRole="header">Withdraw funds</Txt>
      {!hasAccount ? (
        <>
          <Notice tone="warn" icon="bank">Payout account required. Verify your bank account before requesting a withdrawal.</Notice>
          <Btn label="Set up payout account" variant="secondary" onPress={onSetup} />
        </>
      ) : (
        <>
          <Field label="Amount (₦)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
          <Txt variant="caption" color="muted">Minimum {formatKobo(min)} · Available {formatKobo(available)}</Txt>
          {problem ? <Notice tone="danger" icon="alert">{problem}</Notice> : null}
          <Btn label="Request withdrawal" disabled={!ready} onPress={() => setConfirming(true)} />
        </>
      )}
      <Sheet visible={confirming} title="Request withdrawal?" onClose={close}>
        <Txt color="muted">
          Withdraw {formatKobo(kobo ?? 0)} to your verified {bank} account{ending ? ` ending ${ending}` : ''}. Your request requires approval.
        </Txt>
        {withdraw.isError ? (
          <Notice tone="danger" icon="alert">{withdraw.error.message || 'We could not send your request. Nothing was withdrawn.'}</Notice>
        ) : null}
        <View style={styles.dates}>
          <Btn label="Cancel" variant="secondary" disabled={withdraw.isPending} onPress={close} style={{ flex: 1 }} />
          <Btn label="Confirm request" busy={withdraw.isPending} busyLabel="Sending…" disabled={!online} onPress={submit} style={{ flex: 1 }} />
        </View>
      </Sheet>
    </Box>
  )
}

function History({ title, loading, failed, empty, rows, more, loadingMore, onMore }: {
  title: string
  loading: boolean
  failed: boolean
  empty: string
  rows: React.ReactElement[]
  more: boolean
  loadingMore: boolean
  onMore: () => void
}) {
  return (
    <Box style={{ gap: 10 }}>
      <Txt variant="title" accessibilityRole="header">{title}</Txt>
      {loading ? (
        <ShimmerBlock height={56} />
      ) : failed ? (
        <Notice tone="danger" icon="offline">Could not load this list. Pull down to retry.</Notice>
      ) : rows.length === 0 ? (
        <Txt variant="small" color="muted">{empty}</Txt>
      ) : (
        rows.map((row, i) => (
          <View key={row.key} style={{ gap: 10 }}>
            {i > 0 ? <Divider /> : null}
            {row}
          </View>
        ))
      )}
      {more ? <Btn small variant="secondary" label="Load more" busy={loadingMore} busyLabel="Loading…" onPress={onMore} /> : null}
    </Box>
  )
}

function RequestRow({ r }: { r: PayoutRequest }) {
  const status = REQUEST_STATUS[r.status] ?? { label: r.status, tone: 'info' as const }
  const stamp = payoutStamp(r)
  return (
    <View style={{ gap: 3 }}>
      <View style={styles.between}>
        <Pill label={status.label} tone={status.tone} />
        <Money label={formatKobo(r.approved_kobo ?? r.requested_kobo)} size={15} />
      </View>
      {r.approved_kobo != null && r.approved_kobo !== r.requested_kobo ? (
        <Txt variant="caption" color="muted">You asked for {formatKobo(r.requested_kobo)}</Txt>
      ) : null}
      {r.decision_note ? <Txt variant="caption">{r.decision_note}</Txt> : null}
      {r.status === 'FAILED' ? (
        <Txt variant="caption">{r.failure_reason ? `${r.failure_reason}. ` : ''}The money is returned to your available balance.</Txt>
      ) : null}
      {stamp ? <Txt variant="caption" color="muted">{stamp.label} {formatDateTime(stamp.at)}</Txt> : null}
      <Txt variant="caption" color="muted">Requested {formatDateTime(r.created_at)}</Txt>
    </View>
  )
}

function EntryRow({ e }: { e: WalletEntry }) {
  const negative = e.amount_kobo < 0
  return (
    <View style={styles.between}>
      <View style={{ flex: 1 }}>
        <Txt bold style={{ fontSize: 13 }}>{ENTRY_LABEL[e.kind] ?? e.kind}</Txt>
        <Txt variant="caption" color="muted">{formatDateTime(e.created_at)}</Txt>
      </View>
      <Money label={`${negative ? '−' : '+'}${formatKobo(Math.abs(e.amount_kobo))}`} size={15} color={negative ? 'ink' : 'green'} />
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { backgroundColor: '#102c70', borderRadius: 18, padding: 16, gap: 4 },
  heroIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#edf3ff', alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dates: { flexDirection: 'row', gap: 10 },
})
