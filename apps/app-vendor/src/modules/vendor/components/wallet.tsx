import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  DEFAULT_WALLET_RANGE,
  WALLET_RANGE_LABELS,
  payoutStamp,
  type PayoutRequest,
  type WalletEntry,
  type WalletRangePreset,
  type WalletRangeValue,
  type WalletSummary,
} from '@avdan/types'
import {
  Box,
  Btn,
  Chip,
  EmptyBlock,
  Field,
  Gradient,
  Icon,
  LinkBtn,
  Money,
  Notice,
  Sheet,
  ShimmerBlock,
  StatusPill,
  Txt,
  formatDateTime,
  formatKobo,
  useDesign,
  type DesignTone,
} from '@avdan/mobile'

import { useOnline, useWalletActivity, useWalletSummary } from '../hooks/use-account'
import { usePayoutAccount, useRequestWithdrawal, useWalletExport } from '../hooks/use-vendor'
import { ErrorBlock, ProfileFrame, maskAccount } from './profile-kit'

const STATUS: Record<string, { label: string; tone: DesignTone }> = {
  REQUESTED: { label: 'Awaiting approval', tone: 'warn' },
  PROCESSING: { label: 'Sending to bank', tone: 'warn' },
  PAID: { label: 'Paid', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  FAILED: { label: 'Transfer failed', tone: 'danger' },
}

const ENTRY_LABEL: Record<string, string> = {
  ORDER_CREDIT: 'Earning added',
  WITHDRAWAL_HOLD: 'Withdrawal requested',
  WITHDRAWAL_RELEASE: 'Returned to available',
  WITHDRAWAL_REVERSAL: 'Transfer failed, returned',
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Naira text to integer kobo without touching floats. Null when it is not a valid amount. */
export function nairaToKobo(text: string): number | null {
  const clean = text.replace(/[,\s₦]/g, '')
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(clean)
  if (!m) return null
  const whole = Number(m[1])
  const frac = Number((m[2] ?? '').padEnd(2, '0') || '0')
  return whole * 100 + frac
}

function validDate(s: string): boolean {
  return DATE_RE.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime())
}

/** Why a withdrawal cannot be requested right now, or null when it can. */
function withdrawalBlock(summary: WalletSummary | undefined): { kind: 'account' | 'zero' | 'min'; text: string } | null {
  if (!summary) return null
  const min = summary.min_withdrawal_kobo
  if (!summary.has_payout_account) {
    return { kind: 'account', text: 'Add a verified payout account before you can withdraw.' }
  }
  if (summary.available_kobo <= 0) {
    return { kind: 'zero', text: 'Nothing is available to withdraw yet. Earnings appear here after the dispute window.' }
  }
  if (summary.available_kobo < min) {
    return { kind: 'min', text: `Your available balance is below the ${formatKobo(min)} minimum withdrawal.` }
  }
  return null
}

function Tile({ label, value, note, loading }: { label: string; value: number; note: string; loading: boolean }) {
  return (
    <Box style={styles.tile}>
      <Txt variant="small" color="muted">{label}</Txt>
      {loading ? <ShimmerBlock height={24} width="70%" /> : <Money label={formatKobo(value)} size={20} />}
      <Txt variant="caption" color="muted">{note}</Txt>
    </Box>
  )
}

export function Wallet() {
  const { t } = useDesign()
  const router = useRouter()
  const online = useOnline()
  const [range, setRange] = useState<WalletRangeValue>(DEFAULT_WALLET_RANGE)
  const [sheet, setSheet] = useState(false)

  const summaryQ = useWalletSummary(range)
  const summary = summaryQ.data
  const { requests, entries } = useWalletActivity(range)
  const exportCsv = useWalletExport(range)

  const requestRows = useMemo(() => requests.data?.pages.flatMap((p) => p.items) ?? [], [requests.data])
  const requestTotal = requests.data?.pages[0]?.total ?? 0
  const entryRows = useMemo(() => entries.data?.pages.flatMap((p) => p.items) ?? [], [entries.data])
  const entryTotal = entries.data?.pages[0]?.total ?? 0

  const refreshing = summaryQ.isRefetching || requests.isRefetching || entries.isRefetching
  const refetchAll = () => {
    void summaryQ.refetch()
    void requests.refetch()
    void entries.refetch()
  }

  const available = summary?.available_kobo ?? 0
  const block = withdrawalBlock(summary)
  const period = range.preset !== 'all' ? (summary?.period ?? null) : null

  const from = range.customFrom
  const to = range.customTo
  const dateError =
    range.preset !== 'custom'
      ? null
      : (from && !validDate(from)) || (to && !validDate(to))
        ? 'Use the format YYYY-MM-DD, for example 2026-01-31.'
        : from && to && validDate(from) && validDate(to) && from > to
          ? 'The start date must be before the end date.'
          : null

  if (summaryQ.isError && !summary) {
    return (
      <ProfileFrame title="Earnings" onRefresh={refetchAll} refreshing={refreshing}>
        <ErrorBlock title="Couldn’t load your earnings" onRetry={() => void summaryQ.refetch()} />
      </ProfileFrame>
    )
  }

  return (
    <ProfileFrame title="Earnings" onRefresh={refetchAll} refreshing={refreshing}>
      <View style={[styles.hero, { backgroundColor: t.primary }]}>
        <Gradient angle={135} stops={[{ offset: 0, color: '#1a5ae6' }, { offset: 1, color: '#0d3fa8' }]} />
        <Txt variant="small" style={{ color: '#dbe7ff' }}>Available to withdraw</Txt>
        {summaryQ.isLoading ? (
          <ShimmerBlock height={36} width="55%" />
        ) : (
          <Txt color="white" bold style={{ fontSize: 34, lineHeight: 40 }} accessibilityLabel={`${formatKobo(available).replace('₦', 'Naira ')} available`}>
            {formatKobo(available)}
          </Txt>
        )}
        <Txt variant="small" style={{ color: '#dbe7ff' }}>
          Minimum withdrawal {summary ? formatKobo(summary.min_withdrawal_kobo) : '—'}
        </Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Request withdrawal"
          accessibilityState={{ disabled: !!block || !summary || !online }}
          disabled={!!block || !summary || !online}
          onPress={() => setSheet(true)}
          style={[styles.heroBtn, { opacity: block || !summary || !online ? 0.55 : 1 }]}
        >
          <Txt bold style={{ color: '#0d3fa8' }}>Request withdrawal</Txt>
        </Pressable>
      </View>

      {block ? (
        <View style={{ gap: 4 }}>
          <Notice tone="warn" icon="info">{block.text}</Notice>
          {block.kind === 'account' ? (
            <View style={{ alignItems: 'flex-start', paddingLeft: 4 }}>
              <LinkBtn label="Set up now" onPress={() => router.push('/profile/payout')} />
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19 }}>Money journey</Txt>
        <View style={styles.tiles}>
          <Tile loading={summaryQ.isLoading} label="Ongoing" value={(period ?? summary)?.ongoing_kobo ?? 0} note="Orders in progress" />
          <Tile
            loading={summaryQ.isLoading}
            label="Delivered"
            value={period ? period.clearing_kobo : (summary?.clearing_kobo ?? 0) + (summary?.on_hold_kobo ?? 0)}
            note="Clearing dispute window"
          />
          <Tile loading={summaryQ.isLoading} label="Requested" value={(period ?? summary)?.requested_kobo ?? 0} note="Awaiting approval / bank" />
          <Tile loading={summaryQ.isLoading} label="Paid out" value={(period ?? summary)?.paid_out_kobo ?? 0} note="Collected to your bank" />
        </View>
        {period ? <Txt variant="caption" color="muted">Showing activity for {WALLET_RANGE_LABELS[range.preset].toLowerCase()}. Withdrawal limits always use your all-time balance.</Txt> : null}
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19 }}>Withdrawal requests</Txt>
        {requests.isLoading ? (
          <ShimmerBlock height={72} radius={16} />
        ) : requests.isError && requestRows.length === 0 ? (
          <Notice tone="danger" icon="offline">Could not load withdrawal requests. Pull down to retry.</Notice>
        ) : requestRows.length === 0 ? (
          <EmptyBlock icon="card" title="No withdrawal requests yet" text="When you withdraw, each request and its status will show here." />
        ) : (
          <>
            {requestRows.map((r) => <RequestRow key={r.id} r={r} />)}
            <PageFooter shown={requestRows.length} total={requestTotal} more={!!requests.hasNextPage} loading={requests.isFetchingNextPage} onMore={() => void requests.fetchNextPage()} />
          </>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19 }}>Wallet activity</Txt>
        <Box style={{ gap: 12 }}>
          <View style={styles.chips}>
            {(Object.keys(WALLET_RANGE_LABELS) as WalletRangePreset[]).map((preset) => (
              <Chip
                key={preset}
                label={WALLET_RANGE_LABELS[preset]}
                selected={range.preset === preset}
                onPress={() => setRange({ ...range, preset })}
              />
            ))}
          </View>
          {range.preset === 'custom' ? (
            <View style={{ gap: 8 }}>
              <View style={styles.dates}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="From"
                    value={range.customFrom}
                    onChangeText={(v) => setRange({ ...range, customFrom: v.trim() })}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="To"
                    value={range.customTo}
                    onChangeText={(v) => setRange({ ...range, customTo: v.trim() })}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                  />
                </View>
              </View>
              {dateError ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">{dateError}</Txt> : null}
            </View>
          ) : null}
          <Btn
            small
            variant="secondary"
            icon="share"
            label="Download CSV"
            busy={exportCsv.isPending}
            busyLabel="Preparing file"
            disabled={!online || summaryQ.isLoading || !!dateError}
            onPress={() => exportCsv.mutate()}
          />
        </Box>

        {entries.isLoading ? (
          <ShimmerBlock height={72} radius={16} />
        ) : entries.isError && entryRows.length === 0 ? (
          <Notice tone="danger" icon="offline">Could not load wallet activity. Pull down to retry.</Notice>
        ) : entryRows.length === 0 ? (
          <EmptyBlock icon="box" title="No activity yet" text="Earnings appear here as your orders complete." />
        ) : (
          <>
            {entryRows.map((e) => <EntryRow key={e.id} e={e} />)}
            <PageFooter shown={entryRows.length} total={entryTotal} more={!!entries.hasNextPage} loading={entries.isFetchingNextPage} onMore={() => void entries.fetchNextPage()} />
          </>
        )}
      </View>

      <WithdrawSheet visible={sheet} onClose={() => setSheet(false)} summary={summary} />
    </ProfileFrame>
  )
}

function PageFooter({ shown, total, more, loading, onMore }: { shown: number; total: number; more: boolean; loading: boolean; onMore: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Txt variant="caption" color="muted">Showing {shown} of {Math.max(total, shown)}</Txt>
      {more ? <Btn small variant="secondary" label="Load more" busy={loading} busyLabel="Loading" onPress={onMore} /> : null}
    </View>
  )
}

function RequestRow({ r }: { r: PayoutRequest }) {
  const st = STATUS[r.status] ?? { label: r.status, tone: 'soft' as const }
  const stamp = payoutStamp(r)
  return (
    <Box style={{ gap: 6 }}>
      <View style={styles.between}>
        <Money label={formatKobo(r.approved_kobo ?? r.requested_kobo)} size={18} />
        <StatusPill label={st.label} tone={st.tone} />
      </View>
      <Txt variant="small" color="muted">Request #{r.id.slice(-6).toUpperCase()}</Txt>
      {r.approved_kobo != null && r.approved_kobo !== r.requested_kobo ? (
        <Txt variant="small" color="muted">You asked for {formatKobo(r.requested_kobo)}</Txt>
      ) : null}
      {r.status === 'REJECTED' && r.decision_note ? <Txt variant="small">Admin note: {r.decision_note}</Txt> : null}
      {r.status === 'FAILED' ? (
        <Txt variant="small">{r.failure_reason ? `${r.failure_reason}. ` : ''}The money is returned to your available balance.</Txt>
      ) : null}
      {r.status !== 'REJECTED' && r.decision_note ? <Txt variant="small" color="muted">{r.decision_note}</Txt> : null}
      {stamp ? <Txt variant="small">{stamp.label} {formatDateTime(stamp.at)}</Txt> : null}
      <Txt variant="caption" color="muted">Requested {formatDateTime(r.created_at)}</Txt>
    </Box>
  )
}

function EntryRow({ e }: { e: WalletEntry }) {
  const neg = e.amount_kobo < 0
  return (
    <Box style={{ gap: 4 }}>
      <View style={styles.between}>
        <Txt bold style={{ flex: 1 }}>{ENTRY_LABEL[e.kind] ?? e.kind}</Txt>
        <Money label={`${neg ? '−' : '+'}${formatKobo(Math.abs(e.amount_kobo))}`} size={16} color={neg ? 'muted' : 'green'} />
      </View>
      <Txt variant="caption" color="muted">{formatDateTime(e.created_at)}</Txt>
    </Box>
  )
}

type Step = 'form' | 'review' | 'done'

function WithdrawSheet({ visible, onClose, summary }: { visible: boolean; onClose: () => void; summary: WalletSummary | undefined }) {
  const { t } = useDesign()
  const online = useOnline()
  const account = usePayoutAccount()
  const withdraw = useRequestWithdrawal()
  const [step, setStep] = useState<Step>('form')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PayoutRequest | null>(null)

  const available = summary?.available_kobo ?? 0
  const min = summary?.min_withdrawal_kobo ?? 0
  const kobo = nairaToKobo(amount)

  const reset = () => {
    setStep('form')
    setAmount('')
    setError(null)
    setResult(null)
  }
  const close = () => {
    if (withdraw.isPending) return
    onClose()
    reset()
  }

  const review = () => {
    if (kobo == null || kobo <= 0) return setError('Enter an amount in naira, for example 5000.')
    if (!summary?.has_payout_account) return setError('Add a verified payout account first.')
    if (kobo < min) return setError(`The minimum withdrawal is ${formatKobo(min)}.`)
    if (kobo > available) return setError('That is more than your available balance.')
    setError(null)
    setStep('review')
  }

  const confirm = () => {
    if (kobo == null) return
    setError(null)
    // The server decides: the result shown is the request it returns, never an assumed success.
    withdraw.mutate(kobo, {
      onSuccess: (r) => {
        setResult(r)
        setStep('done')
      },
      onError: (e: Error) => setError(e.message || 'We could not send your request. Nothing was withdrawn.'),
    })
  }

  const destination = account.data?.has_payout_account
    ? `${account.data.bank_name ?? 'Bank'} · ${maskAccount(account.data.account_number)}`
    : null

  return (
    <Sheet visible={visible} title={step === 'done' ? 'Request sent' : step === 'review' ? 'Review withdrawal' : 'Request withdrawal'} onClose={close}>
      {step === 'form' ? (
        <>
          <View>
            <Txt variant="small" color="muted">Available balance</Txt>
            <Money label={formatKobo(available)} size={28} />
          </View>
          <Field
            label="Amount (₦)"
            value={amount}
            onChangeText={(v) => { setAmount(v); setError(null) }}
            keyboardType="decimal-pad"
            placeholder={`Minimum ${formatKobo(min)}`}
            error={error ?? undefined}
          />
          {destination ? (
            <Box style={styles.dest}>
              <Icon name="store" size={20} color={t.blue} />
              <View style={{ flex: 1 }}>
                <Txt bold>{destination}</Txt>
                <Txt variant="small" color="muted">{account.data?.account_name}</Txt>
              </View>
            </Box>
          ) : null}
          <Btn label="Review request" disabled={!online || !amount} onPress={review} />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Cancel" size={15} onPress={close} />
          </View>
        </>
      ) : step === 'review' ? (
        <>
          <Box style={{ gap: 8 }}>
            <View style={styles.between}>
              <Txt color="muted">Amount</Txt>
              <Money label={formatKobo(kobo ?? 0)} size={20} />
            </View>
            <View style={styles.between}>
              <Txt color="muted">To</Txt>
              <Txt bold style={{ flexShrink: 1, textAlign: 'right' }}>{destination ?? '—'}</Txt>
            </View>
            {account.data?.account_name ? (
              <View style={styles.between}>
                <Txt color="muted">Account name</Txt>
                <Txt bold style={{ flexShrink: 1, textAlign: 'right' }}>{account.data.account_name}</Txt>
              </View>
            ) : null}
          </Box>
          <Txt variant="small" color="muted">An AVDAN admin reviews each request and sends the approved amount to this account.</Txt>
          {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
          <Btn label="Confirm withdrawal" busy={withdraw.isPending} busyLabel="Sending request" disabled={!online} onPress={confirm} />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Back" size={15} onPress={() => { if (!withdraw.isPending) { setError(null); setStep('form') } }} />
          </View>
        </>
      ) : (
        <>
          <Notice tone="ok" icon="check">
            {result ? `Your request for ${formatKobo(result.requested_kobo)} is ${(STATUS[result.status]?.label ?? result.status).toLowerCase()}.` : 'Your request was received.'}
          </Notice>
          <Txt variant="small" color="muted">Track it under Withdrawal requests. Rejected or failed requests return the money to your available balance.</Txt>
          <Btn label="Done" onPress={close} />
        </>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  hero: { borderRadius: 20, padding: 18, gap: 6, overflow: 'hidden' },
  heroBtn: { marginTop: 10, minHeight: 48, borderRadius: 14, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '47%', flexGrow: 1, gap: 4 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dates: { flexDirection: 'row', gap: 10 },
  dest: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})
