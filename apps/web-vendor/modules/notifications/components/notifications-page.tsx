'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Bell,
  Check,
  CheckCheck,
  MessageSquare,
  Package,
  ShoppingBag,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Button, Pagination, Skeleton, cn } from '@avdan/ui'

import { EmptyState, PageHeader } from '@/components/ui-vendor'

import { ROUTES } from '@/config/routes'
import { formatDateTime, formatRelativeTime } from '@/lib/format'
import { NOTIFICATION_PAGE_SIZE, useMarkAllRead, useMarkRead, useNotifications } from '../hooks/use-notifications'
import type { Notification } from '../services/notifications.service'

const LONG_COPY = 140

function iconFor(type: string): { Icon: LucideIcon; tone: string } {
  if (type === 'vendor_message') return { Icon: MessageSquare, tone: 'bg-info-muted text-info' }
  if (/payout|payment|wallet|earning/.test(type)) return { Icon: Wallet, tone: 'bg-success-muted text-success' }
  if (/order/.test(type)) return { Icon: ShoppingBag, tone: 'bg-warning-muted text-warning' }
  if (/product/.test(type)) return { Icon: Package, tone: 'bg-primary/10 text-primary' }
  return { Icon: Bell, tone: 'bg-muted text-muted-foreground' }
}

function NotificationItem({ notification, onRead, reading }: { notification: Notification; onRead: () => void; reading: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const unread = notification.read_at === null
  const { Icon, tone } = iconFor(notification.type)
  const body = notification.content.body
  const long = body.length > LONG_COPY
  const bodyId = `notif-body-${notification.id}`

  return (
    <article className={cn('flex gap-4 border-b border-border p-4 last:border-0 sm:p-5', unread && 'bg-primary/5')}>
      <span className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full', tone)} aria-hidden>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-bold text-foreground">
            {unread && <span className="sr-only">Unread. </span>}
            {notification.content.title}
          </h3>
          {unread && <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />}
        </div>
        <p id={bodyId} className={cn('mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground', !expanded && 'line-clamp-2')}>
          {body}
        </p>
        <time dateTime={notification.created_at} title={formatDateTime(notification.created_at)} className="mt-1 block text-xs text-muted-foreground">
          {formatRelativeTime(notification.created_at)}
        </time>
        <div className="mt-1 flex flex-wrap items-center gap-x-1">
          {long && (
            <Button type="button" variant="link" className="min-h-11 px-2" aria-expanded={expanded} aria-controls={bodyId} onClick={() => setExpanded((v) => !v)}>
              {expanded ? 'Less' : 'More'}
            </Button>
          )}
          {notification.type === 'vendor_message' && (
            <Button asChild variant="link" className="min-h-11 px-2">
              <Link href={ROUTES.messages}>Open messages</Link>
            </Button>
          )}
          {unread && (
            <Button type="button" variant="link" className="min-h-11 px-2" onClick={onRead} disabled={reading}>
              <Check className="mr-1 h-4 w-4" aria-hidden />
              Mark read
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

export function NotificationsPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, isPlaceholderData, refetch } = useNotifications(page)
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()
  const items = data?.items ?? []
  const unread = data?.unread_count ?? 0
  const totalPages = data ? Math.max(1, Math.ceil(data.total / NOTIFICATION_PAGE_SIZE)) : 1

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        className="mb-0"
        title="Notifications"
        description={<span aria-live="polite">{data ? (unread > 0 ? `${unread} unread` : 'All caught up') : 'Order updates and messages from AVDAN.'}</span>}
        actions={
          unread > 0 ? (
            <Button type="button" variant="outline" className="min-h-11" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              <CheckCheck className="mr-2 h-4 w-4" aria-hidden />
              {markAll.isPending ? 'Updating…' : 'Mark all read'}
            </Button>
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="space-y-3 rounded-2xl border border-border p-4" aria-busy="true" aria-label="Loading notifications">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : isError && !data ? (
        <EmptyState
          art="error"
          title="We could not load your notifications"
          message="There was a problem reaching AVDAN. Please try again."
          action={{ label: 'Retry', onClick: () => void refetch() }}
        />
      ) : items.length === 0 ? (
        <EmptyState
          art="bell"
          title="All caught up"
          message="Order updates and messages will appear here."
          className="py-12"
        />
      ) : (
        <>
          <div className={cn('overflow-hidden rounded-2xl border border-border bg-card shadow-card', isPlaceholderData && 'opacity-70 transition-opacity')}>
            {items.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onRead={() => markRead.mutate(n.id)}
                reading={markRead.isPending && markRead.variables === n.id}
              />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} total={data?.total} pageSize={NOTIFICATION_PAGE_SIZE} noun="notifications" />
        </>
      )}
    </div>
  )
}
