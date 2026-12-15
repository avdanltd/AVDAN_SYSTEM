'use client'

import { EmptyState, PageHeader } from '@/components/ui-vendor'
import { useWallet, useWalletExport } from '../hooks/use-wallet'
import { Balances } from './balances'
import { ActivitySection, RequestsSection } from './history'
import { MoneyJourney } from './money-journey'
import { Notice } from '@/components/ui-vendor'
import { RangeBar } from './range-bar'
import { WithdrawPanel } from './withdraw-panel'

export function EarningsPage() {
  const w = useWallet()
  const csv = useWalletExport(w.params)
  const summary = w.summary.data
  // Total across both lists, so "nothing to export" is decided from the server's counts, not page 1.
  const nothing = (w.entries.data?.total ?? 0) + (w.requests.data?.total ?? 0) === 0

  return (
    <div className="space-y-6">
      <PageHeader title="Earnings" description="Your balances, withdrawals and payment history." className="mb-0" />

      <RangeBar
        range={w.range}
        onChange={w.setRange}
        onExport={() => void csv.run()}
        exporting={csv.outcome === 'busy'}
        exportDisabled={w.summary.isLoading || (!w.summary.isError && nothing)}
      />

      {csv.outcome === 'empty' && <Notice tone="gold">There are no entries to export for this period.</Notice>}
      {csv.outcome === 'failed' && (
        <Notice
          tone="red" urgent
          action={
            <button type="button" className="min-h-11 px-3 text-sm font-bold underline" onClick={() => void csv.run()}>
              Retry
            </button>
          }
        >
          The export failed. Please retry.
        </Notice>
      )}

      {w.summary.isError && !summary ? (
        <EmptyState
          art="error"
          title="We could not load your balances"
          message="There was a problem reaching AVDAN. Please try again."
          action={{ label: 'Retry', onClick: w.refetchAll }}
        />
      ) : (
        <>
          <Balances summary={summary} range={w.range} loading={w.summary.isLoading} />
          <WithdrawPanel summary={summary} loading={w.summary.isLoading} />
        </>
      )}

      <MoneyJourney />
      <RequestsSection query={w.requests} page={w.requestPage} onPage={w.setRequestPage} />
      <ActivitySection query={w.entries} page={w.entryPage} onPage={w.setEntryPage} />
    </div>
  )
}
