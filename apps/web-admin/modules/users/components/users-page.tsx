'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Building2, MoreHorizontal, Plus, Send, ShieldCheck, UserCheck, UserX, Wallet } from 'lucide-react'

import { presetRange, type RangePreset } from '@avdan/types'
import {
  ActionDialog,
  Button,
  DateRangeBar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FilterBar,
  FilterSelect,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  SearchInput,
  StatCard,
  StatusPill,
  formatDay,
  type RecordColumn,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useCan, useSession } from '@/modules/auth/hooks/use-session'
import { useResendInvite, useRevokeInvite } from '../hooks/use-invite-actions'
import { useNewUserStats } from '../hooks/use-new-user-stats'
import { useUpdateUserStatus } from '../hooks/use-update-user-status'
import { useUserCounts } from '../hooks/use-user-counts'
import { useUsers } from '../hooks/use-users'
import type { AdminUser } from '../types'
import { AssignHubDialog } from './assign-hub-dialog'
import { CreateAdminDialog } from './create-admin-dialog'
import { NewUsersPanel } from './new-users-panel'
import { ChangeRoleDialog } from './change-role-dialog'
import { ROLE_FILTERS, STAFF_ROLE_VALUES, roleLabel } from '../roles'

const PAGE_SIZE = 20


const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'pending', label: 'Pending' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'banned', label: 'Banned' },
]

type ActionKind = 'activate' | 'suspend' | 'ban' | 'revoke'

const ACTION_COPY: Record<ActionKind, { title: string; confirm: string; body: (who: string) => string }> = {
  activate: { title: 'Activate user', confirm: 'Activate', body: (who) => `Activate ${who}? They will regain access to the platform.` },
  suspend: { title: 'Suspend user', confirm: 'Suspend', body: (who) => `Suspend ${who}? They will lose access until reactivated.` },
  ban: { title: 'Ban user', confirm: 'Ban user', body: (who) => `This will permanently ban ${who}. They will be unable to access the platform.` },
  revoke: {
    title: 'Revoke invitation',
    confirm: 'Revoke',
    body: (who) => `Revoke the invitation for ${who}? Their link stops working and the account is removed. You can invite them again later.`,
  },
}

const hasMoney = (role: string) => role === 'vendor' || role === 'rider' || role === 'customer'

export function UsersPage() {
  const isAdmin = useCan('users:manage')
  const canManageStaff = useCan('staff:manage')
  const myId = useSession().user?.id
  const [page, setPage] = useState(1)
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [preset, setPreset] = useState<RangePreset>('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [assigning, setAssigning] = useState<AdminUser | null>(null)
  const [changingRole, setChangingRole] = useState<AdminUser | null>(null)
  const [pending, setPending] = useState<{ user: AdminUser; kind: ActionKind } | null>(null)

  // Wait for a pause in typing before asking the server, so each keystroke isn't a request.
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  // Lagos-calendar dates from the preset, or the two pickers when "Pick dates" is chosen.
  const range = preset === 'custom' ? { from: customFrom, to: customTo } : presetRange(preset)
  const period: Record<string, string> = {}
  if (range.from) period.date_from = range.from
  if (range.to) period.date_to = range.to

  const params: Record<string, string> = { page: String(page), page_size: String(PAGE_SIZE), ...period }
  if (role) params.role = role
  if (status) params.status = status
  if (debouncedSearch) params.search = debouncedSearch

  const counts = useUserCounts()
  const stats = useNewUserStats(period)
  const { data, isLoading, isError, refetch } = useUsers(params)
  const update = useUpdateUserStatus()
  const resend = useResendInvite()
  const revoke = useRevokeInvite()

  const total = data?.total ?? 0
  const filtered = Boolean(role || status || debouncedSearch || range.from || range.to)

  function changeRole(next: string) {
    setRole(next)
    setPage(1)
  }

  function clearFilters() {
    setRole('')
    setStatus('')
    setSearch('')
    setDebouncedSearch('')
    setPreset('all')
    setPage(1)
  }

  function closeAction() {
    setPending(null)
    update.reset()
    revoke.reset()
  }

  function confirmAction() {
    if (!pending) return
    if (pending.kind === 'revoke') {
      revoke.mutate(pending.user.id, { onSuccess: closeAction })
      return
    }
    const next = { activate: 'active', suspend: 'suspended', ban: 'banned' }[pending.kind]
    update.mutate({ id: pending.user.id, status: next }, { onSuccess: closeAction })
  }

  function actions(row: AdminUser) {
    const invited = row.status === 'invited'
    const money = !invited && hasMoney(row.role)
    // The API refuses (CANNOT_CHANGE_OWN_STATUS), so these are never offered on your own account.
    const own = row.id === myId
    const canActivate = isAdmin && !invited && row.status !== 'active'
    const canSuspend = isAdmin && !invited && !own && row.status === 'active'
    const canBan = isAdmin && !invited && !own && row.status !== 'banned'
    const canAssign = isAdmin && !invited && row.role === 'agent'
    const canInvite = isAdmin && invited
    const canChangeRole = canManageStaff && !own && (STAFF_ROLE_VALUES as readonly string[]).includes(row.role)

    if (!(money || canActivate || canSuspend || canBan || canAssign || canInvite || canChangeRole)) {
      return <span className="text-xs text-muted-foreground">{own ? 'Your account' : '—'}</span>
    }

    const open = (kind: ActionKind) => setPending({ user: row, kind })
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-11 w-11 p-0" aria-label={`Actions for ${row.name ?? row.email ?? 'user'}`}>
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[&_[role=menuitem]]:min-h-11">
          {canInvite && (
            <>
              <DropdownMenuItem disabled={resend.isPending} onClick={() => resend.mutate(row.id)}>
                <Send className="mr-2 h-4 w-4 text-info" aria-hidden /> Resend invite
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => open('revoke')}>
                <UserX className="mr-2 h-4 w-4" aria-hidden /> Revoke invite
              </DropdownMenuItem>
            </>
          )}
          {canActivate && (
            <DropdownMenuItem onClick={() => open('activate')}>
              <UserCheck className="mr-2 h-4 w-4 text-success" aria-hidden /> Activate
            </DropdownMenuItem>
          )}
          {canSuspend && (
            <DropdownMenuItem onClick={() => open('suspend')}>
              <ShieldCheck className="mr-2 h-4 w-4 text-warning" aria-hidden /> Suspend
            </DropdownMenuItem>
          )}
          {money && (
            <DropdownMenuItem asChild>
              <Link href={`${ROUTES.finance}/${row.role}/${row.id}`}>
                <Wallet className="mr-2 h-4 w-4 text-info" aria-hidden />
                {row.role === 'customer' ? 'Spending' : 'Earnings'}
              </Link>
            </DropdownMenuItem>
          )}
          {canChangeRole && (
            <DropdownMenuItem onClick={() => setChangingRole(row)}>
              <ShieldCheck className="mr-2 h-4 w-4 text-info" aria-hidden /> Change role
            </DropdownMenuItem>
          )}
          {canAssign && (
            <DropdownMenuItem onClick={() => setAssigning(row)}>
              <Building2 className="mr-2 h-4 w-4 text-info" aria-hidden /> Assign hub
            </DropdownMenuItem>
          )}
          {canBan && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => open('ban')}>
                <UserX className="mr-2 h-4 w-4" aria-hidden /> Ban user
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  const columns: RecordColumn<AdminUser>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (row) => (
        <div>
          <p className="font-bold">
            {row.name ?? '—'}
            {row.id === myId && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
          </p>
          <p className="font-mono text-xs text-muted-foreground">{row.id.slice(0, 8)}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Email / phone',
      cell: (row) => (
        <div>
          <p>{row.email ?? '—'}</p>
          <p className="text-xs text-muted-foreground">{row.phone ?? '—'}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', cell: (row) => <StatusPill tone="blue">{roleLabel(row.role)}</StatusPill> },
    { key: 'status', header: 'Status', cell: (row) => <RecordStatusPill status={row.status} /> },
    { key: 'created_at', header: 'Joined', cell: (row) => <span className="whitespace-nowrap">{formatDay(row.created_at)}</span> },
    { key: 'actions', header: 'Actions', actions: true, align: 'right', cell: actions },
  ]

  const copy = pending ? ACTION_COPY[pending.kind] : null
  const who = pending?.user.name ?? pending?.user.email ?? 'this user'

  return (
    <PageWrapper>
      <PageHeader
        title="Users"
        description="Manage marketplace accounts, roles and staff invitations."
        actions={
          canManageStaff && (
            <Button className="min-h-11" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden /> Create staff
            </Button>
          )
        }
      />
      <ReadOnlyNotice permission="users:manage">You can view accounts and their money history. Changing accounts and inviting staff needs an administrator.</ReadOnlyNotice>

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

      <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
        <StatCard label="New users" value={stats.data?.total ?? '—'} hint="Selected period" loading={stats.isLoading} />
        <StatCard label="Active accounts" value={counts.data ? (counts.data.by_status.active ?? 0) : '—'} hint="All time" loading={counts.isLoading} />
        <StatCard label="Staff invitations" value={counts.data ? (counts.data.by_status.invited ?? 0) : '—'} hint="Awaiting acceptance" loading={counts.isLoading} />
      </div>

      <NewUsersPanel params={period} role={role} onRoleChange={changeRole} />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v)
            setPage(1)
          }}
          placeholder="Search name, email or phone"
        />
        <FilterSelect
          label="Role"
          value={role}
          onChange={changeRole}
          options={[{ value: '', label: 'All roles' }, ...ROLE_FILTERS.filter((r) => !r.staff || canManageStaff)].map((o) => ({
            value: o.value,
            label: counts.data ? `${o.label} (${o.value ? (counts.data.by_role[o.value] ?? 0) : counts.data.total})` : o.label,
          }))}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
          options={STATUS_OPTIONS}
        />
      </FilterBar>

      <RecordTable
        label="Users"
        title={
          <>
            <h2 className="text-sm font-bold">User directory</h2>
            {data && <span className="text-xs text-muted-foreground">{total} {filtered ? 'matching' : 'total'}</span>}
          </>
        }
        columns={columns}
        rows={data?.items ?? []}
        rowKey={(row) => row.id}
        loading={isLoading}
        error={isError && !data ? 'Could not load users.' : false}
        onRetry={() => void refetch()}
        filtered={filtered}
        onClearFilters={clearFilters}
        empty={{ title: 'No users yet' }}
        pagination={{ page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), total, pageSize: PAGE_SIZE, noun: 'users', onPageChange: setPage }}
      />

      {createOpen && <CreateAdminDialog onClose={() => setCreateOpen(false)} />}
      {assigning && <AssignHubDialog user={assigning} onClose={() => setAssigning(null)} />}
      {changingRole && <ChangeRoleDialog user={changingRole} onClose={() => setChangingRole(null)} />}

      <ActionDialog
        open={pending !== null}
        onOpenChange={(open) => !open && closeAction()}
        title={copy?.title ?? ''}
        description={copy?.body(who)}
        confirmLabel={copy?.confirm}
        destructive={pending?.kind !== 'activate'}
        requireText={pending?.kind === 'ban' ? 'CONFIRM' : undefined}
        loading={update.isPending || revoke.isPending}
        error={update.error?.message ?? revoke.error?.message}
        onConfirm={confirmAction}
      />
    </PageWrapper>
  )
}
