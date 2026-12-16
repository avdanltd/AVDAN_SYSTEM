'use client'

import { useState } from 'react'

import { RecordTable, formatDateTime, type RecordColumn } from '@avdan/ui'
import { useAuditLog } from '../hooks/use-audit-log'
import type { AuditLogEntry } from '../types'

const words = (value: string) => value.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

const columns: RecordColumn<AuditLogEntry>[] = [
  { key: 'who', header: 'Changed by', cell: (e) => <b>{e.actor_name ?? 'Unknown account'}</b> },
  { key: 'action', header: 'Action', cell: (e) => words(e.action) },
  { key: 'target', header: 'Record', cell: (e) => words(e.resource) },
  { key: 'when', header: 'When (WAT)', cell: (e) => formatDateTime(e.created_at) },
]

export function AuditLogTable() {
  const [page, setPage] = useState(1)
  const query = useAuditLog({ page: String(page), page_size: '20' })

  return (
    <RecordTable
      label="Audit log"
      title={<h2 className="text-base font-bold">Audit log</h2>}
      columns={columns}
      rows={query.data?.items ?? []}
      rowKey={(e) => e.id}
      loading={query.isLoading}
      error={query.isError && !query.data}
      onRetry={() => void query.refetch()}
      empty={{ title: 'No audit entries yet' }}
      pagination={{
        page,
        pages: query.data ? Math.max(1, Math.ceil(query.data.total / (query.data.page_size || 20))) : 1,
        total: query.data?.total,
        pageSize: 20,
        noun: 'entries',
        onPageChange: setPage,
      }}
    />
  )
}
