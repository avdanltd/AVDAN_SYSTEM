'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { FilterTabs, InlineError, Panel, Skeleton } from '@avdan/ui'
import { useNewUserStats } from '../hooks/use-new-user-stats'

const ROLE_TABS: { value: string; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'customer', label: 'Customers' },
  { value: 'vendor', label: 'Vendors' },
  { value: 'rider', label: 'Riders' },
  { value: 'agent', label: 'Hub agents' },
  { value: 'support', label: 'Support' },
  { value: 'admin', label: 'Admins' },
]

function bucketLabel(bucket: string, unit: string): string {
  // Buckets are Lagos calendar days; reading them as UTC keeps the day from shifting.
  const d = new Date(`${bucket}T00:00:00Z`)
  if (unit === 'month') return d.toLocaleDateString('en-NG', { month: 'short', year: '2-digit', timeZone: 'UTC' })
  const base = d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return unit === 'week' ? `Wk ${base}` : base
}

/**
 * How many accounts joined in the chosen period, split by role (pick a role to filter the list
 * below), with a day / week / month chart. Counts every account created, including customers who
 * haven't verified their email yet.
 */
export function NewUsersPanel({
  params,
  role,
  onRoleChange,
}: {
  /** Period only; the role split needs every role counted. */
  params: Record<string, string>
  role: string
  onRoleChange: (role: string) => void
}) {
  const all = useNewUserStats(params)
  const chosen = useNewUserStats(role ? { ...params, role } : params)
  const { data, isLoading, isError } = chosen

  const unit = data?.bucket ?? 'day'
  const chart = (data?.series ?? []).map((p) => ({ name: bucketLabel(p.bucket, unit), total: p.total }))

  return (
    <Panel className="space-y-4">
      <div>
        <h2 className="text-base font-bold">New account registrations</h2>
        <p className="text-xs text-muted-foreground">
          {data ? `${data.total} new · ${data.active} verified · ${data.total - data.active} not yet verified. ` : ''}
          Select a role to filter the user list.
        </p>
      </div>

      <FilterTabs
        label="New users by role"
        value={role}
        onChange={onRoleChange}
        options={ROLE_TABS.map((t) => ({
          ...t,
          count: all.data ? (t.value ? (all.data.by_role[t.value] ?? 0) : all.data.total) : undefined,
        }))}
      />

      {isError ? (
        <InlineError
          message="Couldn't load the new-user numbers."
          onRetry={() => {
            void all.refetch()
            void chosen.refetch()
          }}
        />
      ) : (
        <div className="h-44 w-full">
          {isLoading ? (
            <Skeleton className="h-full w-full" />
          ) : chart.every((p) => p.total === 0) ? (
            <p className="flex h-full items-center justify-center text-sm text-muted-foreground">No sign-ups in this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  contentStyle={{
                    background: 'hsl(var(--popover))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" name="New users" fill="hsl(var(--info))" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </Panel>
  )
}
