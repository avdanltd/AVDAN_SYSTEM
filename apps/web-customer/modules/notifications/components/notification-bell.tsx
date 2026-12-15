'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Bell } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'

import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, Skeleton, cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { notificationsService } from '../services/notifications.service'
import { useMarkAllRead, useMarkRead, useNotifications } from '../hooks/use-notifications'
import { formatAgo, notificationIcon } from './notification-parts'

/**
 * The bell in the top bar. With unread notifications it jingles and carries a red count badge.
 * Clicking it opens a small popup of the latest few, with "View all" leading to the full page.
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const { data } = useQuery({
    // Shares the ['notifications'] prefix so marking read refreshes this immediately.
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationsService.getNotifications({ page: '1', page_size: '1' }),
    refetchInterval: 30_000,
    staleTime: 10_000,
    select: (d) => d.unread_count ?? 0,
  })
  const unread = data ?? 0

  const { data: recent, isLoading, error } = useNotifications({ page: '1', page_size: '5' }, open)
  const { mutate: markRead } = useMarkRead()
  const { mutate: markAllRead, isPending } = useMarkAllRead()
  const items = recent?.items ?? []

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell className={cn('h-5 w-5', unread > 0 && 'avdan-animate-bell-ring text-primary')} />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <b className="text-[1.05rem]">Notifications</b>
          {unread > 0 && (
            <button type="button" disabled={isPending} onClick={() => markAllRead()} className="min-h-8 text-[0.88rem] font-bold text-info hover:underline">
              Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[22rem] overflow-y-auto">
          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : error ? (
            <p className="p-5 text-center text-sm text-muted-foreground">Could not load notifications. Try again shortly.</p>
          ) : items.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No notifications yet. Order updates will show here.</p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.read_at) markRead(n.id)
                    }}
                    className={cn('flex w-full gap-3 border-b border-border px-4 py-3 text-left last:border-b-0 hover:bg-secondary/60', !n.read_at && 'bg-accent')}
                  >
                    <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', n.read_at ? 'bg-muted text-muted-foreground' : 'bg-info/15 text-info')}>
                      {notificationIcon(n.type ?? '')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={cn('text-sm', n.read_at ? 'font-normal' : 'font-semibold')}>{n.content.title}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{formatAgo(n.created_at)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[0.85rem] text-muted-foreground">{n.content.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link href={ROUTES.notifications} onClick={() => setOpen(false)} className="block border-t border-border px-4 py-3 text-center font-bold text-info hover:bg-secondary/60">
          View all
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
