'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CheckCircle2, MoreHorizontal, PauseCircle, Star, Trash2, XCircle } from 'lucide-react'

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FilterTabs,
  Notice,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  StatCard,
  StatusPill,
  formatDay,
  type RecordColumn,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useAdminVendors } from '../hooks/use-admin-vendors'
import { useVendorCounts } from '../hooks/use-vendor-counts'
import type { AdminVendor } from '../types'
import { BranchRequestsPanel } from './branch-requests-panel'
import { VendorStatusDialog, type VendorStatusAction, type VendorStatusTarget } from './vendor-status-dialog'

const PAGE_SIZE = 20

// `count` is the key into GET /admin/vendors/counts, so every option can show how many it holds.
const STATUS_TABS = [
  { value: '', label: 'All', count: 'all' },
  { value: 'incomplete', label: 'Incomplete profile', count: 'incomplete' },
  { value: 'pending', label: 'Pending', count: 'pending' },
  { value: 'active', label: 'Active', count: 'active' },
  { value: 'suspended', label: 'Suspended', count: 'suspended' },
  { value: 'rejected', label: 'Rejected', count: 'rejected' },
  { value: 'deleted', label: 'Deleted', count: 'deleted' },
]

export function VendorsPage() {
  const router = useRouter()
  const isAdmin = useCan('vendors:approve')
  const canRestore = useCan('vendors:restore')
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [target, setTarget] = useState<VendorStatusTarget | null>(null)

  const params: Record<string, string> = { page: String(page), page_size: String(PAGE_SIZE) }
  // "Incomplete profile" is a filter of its own, never a status the API should match.
  if (status === 'incomplete') params.incomplete = 'true'
  else if (status) params.status = status

  const { data, isLoading, isError, refetch } = useAdminVendors(params)
  const counts = useVendorCounts()
  const total = data?.total ?? 0
  const incomplete = counts.data?.incomplete ?? 0

  function changeStatus(next: string) {
    setStatus(next)
    setPage(1)
  }

  function ask(vendor: AdminVendor, action: VendorStatusAction) {
    setTarget({ id: vendor.id, name: vendor.name, action })
  }

  const columns: RecordColumn<AdminVendor>[] = [
    {
      key: 'name',
      header: 'Vendor',
      cell: (row) => (
        <div className="flex items-center gap-3">
          {row.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={row.logo_url} alt="" className="h-10 w-10 shrink-0 rounded-[10px] border border-border object-cover" />
          ) : (
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-secondary text-xs font-bold text-muted-foreground">
              {row.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-bold">{row.name}</p>
            <p className="font-mono text-xs text-muted-foreground">{row.id.slice(0, 8)}</p>
          </div>
        </div>
      ),
    },
    { key: 'status', header: 'Status', cell: (row) => <RecordStatusPill status={row.status} /> },
    {
      key: 'profile',
      header: 'Profile',
      cell: (row) => {
        if (!row.missing) return '—'
        return row.missing.length ? (
          <span title={`Not filled in yet: ${row.missing.join(', ')}`}>
            <StatusPill tone="amber">{row.missing.length} missing</StatusPill>
          </span>
        ) : (
          <StatusPill tone="green">Complete</StatusPill>
        )
      },
    },
    {
      key: 'rating',
      header: 'Rating',
      cell: (row) => (
        <span className="inline-flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-warning text-warning" aria-hidden />
          {row.rating?.toFixed(1) ?? 'N/A'}
        </span>
      ),
    },
    { key: 'created_at', header: 'Joined', cell: (row) => <span className="whitespace-nowrap">{formatDay(row.created_at)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      align: 'right',
      cell: (row) => (
        <>
          <Button asChild variant="outline" className="min-h-11">
            <Link href={ROUTES.vendor(row.id)}>View profile</Link>
          </Button>
          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-11 w-11 p-0" aria-label={`Actions for ${row.name}`}>
                  <MoreHorizontal className="h-4 w-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="[&_[role=menuitem]]:min-h-11">
                {row.status === 'deleted' && canRestore && (
                  <DropdownMenuItem onClick={() => ask(row, 'restore')}>
                    <CheckCircle2 className="mr-2 h-4 w-4 text-success" aria-hidden /> Restore
                  </DropdownMenuItem>
                )}
                {row.status !== 'active' && row.status !== 'deleted' && (
                  <DropdownMenuItem onClick={() => ask(row, 'approve')}>
                    <CheckCircle2 className="mr-2 h-4 w-4 text-success" aria-hidden /> Approve
                  </DropdownMenuItem>
                )}
                {row.status === 'active' && (
                  <DropdownMenuItem onClick={() => ask(row, 'suspend')}>
                    <PauseCircle className="mr-2 h-4 w-4 text-warning" aria-hidden /> Suspend
                  </DropdownMenuItem>
                )}
                {row.status !== 'rejected' && row.status !== 'deleted' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => ask(row, 'reject')}>
                      <XCircle className="mr-2 h-4 w-4" aria-hidden /> Reject
                    </DropdownMenuItem>
                  </>
                )}
                {row.status !== 'deleted' && (
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => ask(row, 'delete')}>
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden /> Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      ),
    },
  ]

  // Only show the column when the list actually says what each store is missing.
  const hasMissing = (data?.items ?? []).some((v) => v.missing !== undefined)
  const visibleColumns = hasMissing ? columns : columns.filter((c) => c.key !== 'profile')

  return (
    <PageWrapper>
      <PageHeader title="Vendors" description="Manage onboarding, business relationships and marketplace sellers." />
      <ReadOnlyNotice permission="vendors:approve">You can view vendors and message them. Approvals, suspensions and branch decisions need an administrator.</ReadOnlyNotice>

      {incomplete > 0 && status !== 'incomplete' && (
        <Notice
          tone="gold"
          icon={<AlertTriangle className="h-4 w-4" />}
          action={
            <Button variant="outline" className="min-h-11" onClick={() => changeStatus('incomplete')}>
              View incomplete
            </Button>
          }
        >
          <strong>
            {incomplete} vendor{incomplete === 1 ? " hasn't" : "s haven't"} filled in all the requirements.
          </strong>{' '}
          Review missing information before approving.
        </Notice>
      )}

      <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2">
        {(
          [
            ['All vendors', 'all'],
            ['Active', 'active'],
            ['Pending approval', 'pending'],
            ['Incomplete profiles', 'incomplete'],
          ] as const
        ).map(([label, key]) => (
          <StatCard key={key} label={label} value={counts.data ? (counts.data[key] ?? 0) : '—'} loading={counts.isLoading} />
        ))}
      </div>

      <BranchRequestsPanel />

      <FilterTabs
        label="Vendor status"
        value={status}
        onChange={changeStatus}
        options={STATUS_TABS.map((t) => ({ value: t.value, label: t.label, count: counts.data?.[t.count] }))}
      />

      <RecordTable
        label="Vendors"
        title={
          <>
            <h2 className="text-sm font-bold">Vendor directory</h2>
            {data && <span className="text-xs text-muted-foreground">{total} {status ? 'matching' : 'total'}</span>}
          </>
        }
        columns={visibleColumns}
        rows={data?.items ?? []}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(ROUTES.vendor(row.id))}
        loading={isLoading}
        error={isError && !data ? 'Could not load vendors.' : false}
        onRetry={() => void refetch()}
        filtered={status !== ''}
        onClearFilters={() => changeStatus('')}
        empty={{ title: 'No vendors yet', art: 'store' }}
        pagination={{ page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), total, pageSize: PAGE_SIZE, noun: 'vendors', onPageChange: setPage }}
      />

      {target && <VendorStatusDialog target={target} onClose={() => setTarget(null)} />}
    </PageWrapper>
  )
}
