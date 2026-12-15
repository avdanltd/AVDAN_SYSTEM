'use client'

import type { ReactNode } from 'react'
import { Card, Pagination, Skeleton, cn } from '@avdan/ui'
import { payoutStamp, type PaginatedResponse, type PayoutRequest, type PayoutStatus, type WalletEntry } from '@avdan/types'
import type { UseQueryResult } from '@tanstack/react-query'

import { formatDateTime } from '@/lib/format'
import { ENTRY_LABEL, PAGE_SIZE, TRANSFER_LABEL, TRANSFER_TONE } from '../constants'
import { EmptyState, Notice, formatNaira, formatNairaSigned } from '@/components/ui-vendor'

const TONE_CLASS = {
  warning: 'bg-warning-muted text-foreground',
  info: 'bg-info-muted text-foreground',
  success: 'bg-success-muted text-foreground',
  danger: 'bg-destructive/10 text-destructive',
} as const

/** A status always carries its words; colour only reinforces. */
function StatusPill({ status }: { status: string }) {
  const known = status in TRANSFER_LABEL
  const tone = known ? TRANSFER_TONE[status as PayoutStatus] : 'info'
  return (
    <span className={cn('inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-bold', TONE_CLASS[tone])}>
      {known ? TRANSFER_LABEL[status as PayoutStatus] : status}
    </span>
  )
}

interface Col<T> {
  key: string
  label: string
  align?: 'right'
  cell: (row: T) => ReactNode
}

/** Table from tablet up; labelled cards on phones. */
function Grid<T>({ cols, rows, id }: { cols: Col<T>[]; rows: T[]; id: (row: T) => string }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              {cols.map((c) => (
                <th key={c.key} scope="col" className={cn('px-4 py-3 font-bold', c.align === 'right' && 'text-right')}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={id(r)} className="border-b border-border last:border-0">
                {cols.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3 align-top', c.align === 'right' && 'text-right tabular-nums')}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r) => (
          <li key={id(r)} className="space-y-1.5 p-4">
            {cols.map((c) => (
              <div key={c.key} className="flex items-start justify-between gap-4 text-sm">
                <span className="text-muted-foreground">{c.label}</span>
                <span className={cn('min-w-0 text-right', c.align === 'right' && 'tabular-nums')}>{c.cell(r)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  )
}

function Section<T>({
  title,
  query,
  page,
  onPage,
  empty,
  cols,
  id,
  noun,
}: {
  title: string
  query: UseQueryResult<PaginatedResponse<T>>
  page: number
  onPage: (p: number) => void
  empty: { title: string; description: string }
  cols: Col<T>[]
  id: (row: T) => string
  noun: string
}) {
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  return (
    <section className="space-y-3" aria-labelledby={`h-${noun}`}>
      <h2 id={`h-${noun}`} className="text-lg font-bold text-foreground">
        {title}
      </h2>
      {query.isError && !data ? (
        <Notice
          tone="red" urgent
          action={
            <button type="button" onClick={() => void query.refetch()} className="min-h-11 rounded-md px-3 text-sm font-bold underline">
              Retry
            </button>
          }
        >
          We could not load this list.
        </Notice>
      ) : query.isLoading ? (
        <Card className="space-y-3 p-4" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </Card>
      ) : !data || data.items.length === 0 ? (
        <EmptyState art="empty" title={empty.title} message={empty.description} />
      ) : (
        <Card className={cn('overflow-hidden shadow-card', query.isPlaceholderData && 'opacity-70 transition-opacity')}>
          <Grid cols={cols} rows={data.items} id={id} />
          <div className="border-t border-border p-3">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={onPage}
              total={data.total}
              pageSize={PAGE_SIZE}
              noun={noun}
              variant="bar"
            />
          </div>
        </Card>
      )}
      {query.isError && data && (
        <Notice tone="red" urgent action={<button type="button" onClick={() => void query.refetch()} className="min-h-11 px-3 text-sm font-bold underline">Retry</button>}>
          Could not refresh this list. Showing the last page loaded.
        </Notice>
      )}
    </section>
  )
}

const requestCols: Col<PayoutRequest>[] = [
  { key: 'date', label: 'Requested', cell: (r) => formatDateTime(r.created_at) },
  { key: 'asked', label: 'Amount asked', align: 'right', cell: (r) => formatNaira(r.requested_kobo) },
  {
    key: 'approved',
    label: 'Approved',
    align: 'right',
    cell: (r) => (r.approved_kobo != null ? formatNaira(r.approved_kobo) : '—'),
  },
  {
    key: 'status',
    label: 'Status',
    cell: (r) => {
      const stamp = payoutStamp(r)
      return (
        <div className="space-y-1">
          <StatusPill status={r.status} />
          {stamp && (
            <p className="text-xs text-muted-foreground">
              {stamp.label} {formatDateTime(stamp.at)}
            </p>
          )}
        </div>
      )
    },
  },
  {
    key: 'note',
    label: 'Note from AVDAN',
    cell: (r) => r.decision_note || (r.failure_reason ? 'Bank transfer failed' : '—'),
  },
]

const entryCols: Col<WalletEntry>[] = [
  { key: 'date', label: 'Date', cell: (e) => formatDateTime(e.created_at) },
  { key: 'what', label: 'Activity', cell: (e) => ENTRY_LABEL[e.kind] ?? e.kind },
  {
    key: 'amount',
    label: 'Amount',
    align: 'right',
    cell: (e) => (
      <span className={e.amount_kobo < 0 ? 'text-muted-foreground' : 'font-bold text-foreground'}>
        {formatNairaSigned(e.amount_kobo)}
      </span>
    ),
  },
]

export function RequestsSection(props: {
  query: UseQueryResult<PaginatedResponse<PayoutRequest>>
  page: number
  onPage: (p: number) => void
}) {
  return (
    <Section
      title="Withdrawal requests"
      noun="requests"
      id={(r) => r.id}
      cols={requestCols}
      empty={{ title: 'No withdrawal requests yet', description: 'Track your requests and approved amounts here.' }}
      {...props}
    />
  )
}

export function ActivitySection(props: {
  query: UseQueryResult<PaginatedResponse<WalletEntry>>
  page: number
  onPage: (p: number) => void
}) {
  return (
    <Section
      title="Wallet activity"
      noun="entries"
      id={(e) => e.id}
      cols={entryCols}
      empty={{ title: 'No transactions', description: 'Credits and transfers will appear here as orders complete.' }}
      {...props}
    />
  )
}
