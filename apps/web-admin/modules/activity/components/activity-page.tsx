'use client'

import { useEffect, useState } from 'react'

import { presetRange, type RangePreset } from '@avdan/types'
import {
  DateRangeBar,
  FilterBar,
  FilterSelect,
  PageHeader,
  RecordTable,
  SearchInput,
  StatusPill,
  formatDateTime,
  type RecordColumn,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { formatKobo } from '@/lib/format'
import { useActivityLog } from '../hooks/use-activity-log'
import { ACTION_GROUPS, actionLabel, words } from '../labels'
import type { ActivityEntry } from '../types'

const PAGE_SIZE = 20

/** "status: active → suspended" for each field that changed. */
function changes(e: ActivityEntry): string[] {
  const before = e.before ?? {}
  const after = e.metadata ?? {}
  return Object.keys(after)
    .filter((k) => k !== 'reason' && k !== 'note' && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .slice(0, 4)
    .map((k) => {
      const show = (v: unknown) => (v === undefined || v === null ? '—' : typeof v === 'object' ? 'updated' : String(v))
      return k in before ? `${words(k)}: ${show(before[k])} → ${show(after[k])}` : `${words(k)}: ${show(after[k])}`
    })
}

const columns: RecordColumn<ActivityEntry>[] = [
  { key: 'when', header: 'When (WAT)', cell: (e) => <span className="whitespace-nowrap">{formatDateTime(e.created_at)}</span> },
  {
    key: 'who',
    header: 'Who',
    cell: (e) => (
      <div>
        <p className="font-bold">{e.actor_name ?? 'Unknown account'}</p>
        {e.actor_role_label && <StatusPill tone="blue">{e.actor_role_label}</StatusPill>}
      </div>
    ),
  },
  {
    key: 'what',
    header: 'What they did',
    cell: (e) => (
      <div>
        <p className="font-bold">{actionLabel(e.action)}</p>
        <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {e.target_label ?? words(e.resource)}
          {e.resource_id && <span className="font-mono"> · {e.resource_id.slice(0, 8)}</span>}
        </p>
      </div>
    ),
  },
  {
    key: 'why',
    header: 'Note and details',
    cell: (e) => {
      const lines = changes(e)
      return (
        <div className="max-w-sm space-y-0.5 text-sm [overflow-wrap:anywhere]">
          {e.reason ? <p>{e.reason}</p> : <p className="text-muted-foreground">No note</p>}
          {e.amount_kobo !== null && <p className="text-xs font-bold">{formatKobo(e.amount_kobo)}</p>}
          {e.reference && <p className="font-mono text-xs text-muted-foreground">Ref {e.reference}</p>}
          {lines.map((l) => (
            <p key={l} className="text-xs text-muted-foreground">
              {l}
            </p>
          ))}
        </div>
      )
    },
  },
]

/** Who did what, when and why. Nothing here can be edited or deleted. Super Admin only. */
export function ActivityPage() {
  const [page, setPage] = useState(1)
  const [group, setGroup] = useState('')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [preset, setPreset] = useState<RangePreset>('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  const range = preset === 'custom' ? { from: customFrom, to: customTo } : presetRange(preset)
  const params: Record<string, string> = { page: String(page), page_size: String(PAGE_SIZE) }
  if (group) params.action_group = group
  if (debounced) params.search = debounced
  if (range.from) params.date_from = range.from
  if (range.to) params.date_to = range.to

  const { data, isLoading, isError, refetch } = useActivityLog(params)
  const total = data?.total ?? 0
  const filtered = Boolean(group || debounced || range.from || range.to)

  function clearFilters() {
    setGroup('')
    setSearch('')
    setDebounced('')
    setPreset('all')
    setPage(1)
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Activity log"
        description="Who did what, when and why. Entries are permanent: they can't be edited or deleted."
      />

      <DateRangeBar
        variant="soft"
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        onPreset={(p) => {
          setPreset(p)
          setPage(1)
        }}
        onCustomFrom={(v) => {
          setCustomFrom(v)
          setPage(1)
        }}
        onCustomTo={(v) => {
          setCustomTo(v)
          setPage(1)
        }}
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v)
            setPage(1)
          }}
          placeholder="Search a person, vendor, note or reference"
        />
        <FilterSelect
          label="Activity"
          value={group}
          onChange={(v) => {
            setGroup(v)
            setPage(1)
          }}
          options={ACTION_GROUPS}
        />
      </FilterBar>

      <RecordTable
        label="Activity log"
        title={
          <>
            <h2 className="text-sm font-bold">Activity</h2>
            {data && <span className="text-xs text-muted-foreground">{total} {filtered ? 'matching' : 'total'}</span>}
          </>
        }
        columns={columns}
        rows={data?.items ?? []}
        rowKey={(e) => e.id}
        loading={isLoading}
        error={isError && !data ? 'Could not load the activity log.' : false}
        onRetry={() => void refetch()}
        filtered={filtered}
        onClearFilters={clearFilters}
        empty={{ title: 'No activity yet' }}
        pagination={{ page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), total, pageSize: PAGE_SIZE, noun: 'entries', onPageChange: setPage }}
      />
    </PageWrapper>
  )
}
