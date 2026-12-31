'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, ChevronRight, Star, Store, UserPlus } from 'lucide-react'

import { Button, PageHeader, Pagination, Panel, Skeleton, StateView, cn, formatAgo, formatDay, toast } from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { ROUTES } from '@/config/routes'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useMarkAllRead, useMarkRead, useNotifications } from '../hooks/use-notifications'
import type { Notification } from '../services/notifications.service'

const PAGE_SIZE = 20
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** Where a notification leads, or null when there is nothing this person may open. */
function destinationFor(n: Notification, isAdmin: boolean): string | null {
  if (n.type === 'new_user') return ROUTES.users
  if (n.type === 'branch_request') return ROUTES.vendors
  if (n.type === 'vendor_message' && typeof n.content.vendor_id === 'string') return ROUTES.vendor(n.content.vendor_id)
  // Reviews is closed to support.
  if (n.type === 'review_report') return isAdmin ? ROUTES.reviews : null
  return null
}

const ICONS: Record<string, typeof Bell> = {
  new_user: UserPlus,
  vendor_message: Store,
  branch_request: Store,
  review_report: Star,
}

export function NotificationsPage() {
  const router = useRouter()
  const canSeeReviews = useCan('reviews:view')
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch } = useNotifications({ page: String(page), page_size: String(PAGE_SIZE) })
  const { mutate: markRead } = useMarkRead()
  const { mutate: markAllRead, isPending: markingAll } = useMarkAllRead()

  const items = data?.items ?? []
  const unread = data?.unread_count ?? 0

  return (
    <PageWrapper className="max-w-3xl">
      <PageHeader
        title="Notifications"
        description={!data ? 'Updates about people and marketplace operations.' : unread > 0 ? `${unread} unread` : 'You are all caught up'}
        actions={
          unread > 0 && (
            <Button
              variant="outline"
              className="min-h-11"
              disabled={markingAll}
              onClick={() =>
                markAllRead(undefined, {
                  onSuccess: () => toast.success('All notifications marked as read'),
                  onError: () => toast.error('Could not mark notifications as read'),
                })
              }
            >
              {markingAll ? 'Marking…' : 'Mark all as read'}
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="space-y-3" aria-busy>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : isError && !data ? (
        <StateView art="error" title="Could not load notifications" message="Check your connection and try again." action={{ label: 'Retry', onClick: () => void refetch() }} />
      ) : items.length === 0 ? (
        <StateView art="bell" title="You're all caught up" message="New notifications will appear here." />
      ) : (
        <Panel pad={false} className="overflow-hidden">
          <ul>
            {items.map((n) => {
              const to = destinationFor(n, canSeeReviews)
              const Icon = ICONS[n.type] ?? Bell
              const fresh = !n.read_at
              const old = Date.now() - new Date(n.created_at).getTime() > WEEK_MS
              const body = (
                <>
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full', fresh ? 'bg-info-muted text-info' : 'bg-secondary text-muted-foreground')}>
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className={cn('block text-sm', fresh && 'font-bold')}>{n.content.title}</span>
                    <span className="block text-sm text-muted-foreground">{n.content.body}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {old ? formatDay(n.created_at) : formatAgo(n.created_at)}
                    </span>
                  </span>
                  {fresh && (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-info">
                      <span className="sr-only">Unread</span>
                    </span>
                  )}
                  {to && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                </>
              )
              const row = cn('flex w-full items-center gap-3 px-4 py-3.5 text-left', fresh && 'bg-info-muted/40')
              return (
                <li key={n.id} className="border-t border-border first:border-t-0">
                  {to || fresh ? (
                    <button
                      type="button"
                      className={cn(row, 'hover:bg-secondary focus-visible:-outline-offset-4')}
                      onClick={() => {
                        if (fresh) markRead(n.id)
                        if (to) router.push(to)
                      }}
                    >
                      {body}
                    </button>
                  ) : (
                    <div className={row}>{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
          {data && data.total > PAGE_SIZE && (
            <Pagination variant="bar" page={page} totalPages={Math.ceil(data.total / PAGE_SIZE)} total={data.total} pageSize={PAGE_SIZE} onPageChange={setPage} />
          )}
        </Panel>
      )}
    </PageWrapper>
  )
}
