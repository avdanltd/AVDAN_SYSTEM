'use client'

import { useState } from 'react'
import { Building2, ExternalLink, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'

import {
  ActionDialog,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FilterBar,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  SearchInput,
  StatCard,
  type RecordColumn,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useHubs } from '@/modules/users/hooks/use-hubs'
import type { Hub } from '@/modules/users/types'
import { useDeleteHub } from '../hooks/use-hub-actions'
import { HubFormDialog } from './hub-form-dialog'

function HubLocation({ hub }: { hub: Hub }) {
  const address = hub.address || [hub.street, hub.city, hub.lga, hub.state].filter(Boolean).join(', ')
  const note = [hub.landmark, hub.description].filter(Boolean).join(' · ')
  const pinned = hub.lat !== null && hub.lng !== null
  if (!address && !note && !pinned) return <span className="text-muted-foreground">Not set yet</span>
  return (
    <div>
      {address && <p>{address}</p>}
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {pinned && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${hub.lat},${hub.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-info hover:underline"
        >
          Open map <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      )}
    </div>
  )
}

export function HubsPage() {
  const isAdmin = useCan('hubs:edit')
  const { data, isLoading, isError, refetch } = useHubs()
  const remove = useDeleteHub()
  const [search, setSearch] = useState('')
  // `'new'` creates; a hub edits it.
  const [form, setForm] = useState<Hub | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Hub | null>(null)

  const hubs = data ?? []
  const term = search.trim().toLowerCase()
  const rows = term ? hubs.filter((h) => h.name.toLowerCase().includes(term)) : hubs
  const activeCount = hubs.filter((h) => h.active).length
  const capacity = hubs.reduce((sum, h) => sum + h.capacity, 0)
  const unknown = isError && !data

  function closeDelete() {
    setDeleting(null)
    remove.reset()
  }

  const columns: RecordColumn<Hub>[] = [
    {
      key: 'name',
      header: 'Hub',
      cell: (hub) => (
        <div className="flex items-center gap-2.5">
          <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="font-bold">{hub.name}</p>
            <p className="font-mono text-xs text-muted-foreground">{hub.id.slice(0, 8)}</p>
          </div>
        </div>
      ),
    },
    { key: 'location', header: 'Location', cell: (hub) => <HubLocation hub={hub} /> },
    { key: 'capacity', header: 'Capacity', align: 'right', cell: (hub) => `${hub.capacity.toLocaleString('en-NG')} orders` },
    { key: 'status', header: 'Status', cell: (hub) => <RecordStatusPill status={hub.active ? 'active' : 'inactive'} /> },
  ]

  // Creating, editing and deleting hubs is admin only.
  if (isAdmin) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      actions: true,
      align: 'right',
      className: 'lg:w-16',
      cell: (hub) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-11 w-11 p-0" aria-label={`Actions for ${hub.name}`}>
              <MoreHorizontal className="h-4 w-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="min-h-11" onClick={() => setForm(hub)}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" onClick={() => setDeleting(hub)}>
              <Trash2 className="mr-2 h-4 w-4" aria-hidden /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    })
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Hubs"
        description="Manage fulfilment locations and capacity."
        actions={
          isAdmin && (
            <Button className="min-h-11" onClick={() => setForm('new')}>
              <Plus className="mr-2 h-4 w-4" aria-hidden /> Create hub
            </Button>
          )
        }
      />
      <ReadOnlyNotice permission="hubs:edit">You can view hubs. Creating, editing and deleting them needs an administrator.</ReadOnlyNotice>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Active hubs" value={unknown ? '—' : activeCount} hint={unknown ? undefined : `of ${hubs.length} registered`} loading={isLoading} />
        <StatCard label="Total capacity" value={unknown ? '—' : capacity.toLocaleString('en-NG')} hint="Orders across all hubs" loading={isLoading} />
      </div>

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search hub name" />
      </FilterBar>

      <RecordTable
        label="Hubs"
        columns={columns}
        rows={rows}
        rowKey={(hub) => hub.id}
        loading={isLoading}
        error={unknown ? 'Could not load hubs.' : false}
        onRetry={() => void refetch()}
        filtered={term !== ''}
        onClearFilters={() => setSearch('')}
        empty={{ title: 'No hubs yet', message: isAdmin ? 'Create one to assign agents.' : 'No hubs have been created.', art: 'store' }}
      />

      {form && <HubFormDialog hub={form === 'new' ? null : form} onClose={() => setForm(null)} />}

      <ActionDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && closeDelete()}
        title="Delete hub"
        description={
          deleting
            ? `Delete "${deleting.name}"? Agents assigned to this hub will be unassigned. A hub with orders in progress or quality-check history cannot be deleted. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: closeDelete })}
      />
    </PageWrapper>
  )
}
