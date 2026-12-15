'use client'

import Link from 'next/link'
import { Bell } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  cn,
} from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useNotifications } from '@/modules/notifications/hooks/use-notifications'
import { formatRelativeTime } from '@/lib/format'

/** Bell with an unread dot (the notifications service's unread_count) and a short recent list. */
export function NotificationsBell() {
  const { data, isPending, isError, refetch } = useNotifications()
  const unread = data?.unread_count ?? 0
  const recent = (data?.items ?? []).slice(0, 5)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications, all read'}
          className="relative grid h-11 w-11 place-items-center rounded-xl text-foreground hover:bg-info-muted hover:text-info"
        >
          <Bell className="h-5 w-5" aria-hidden />
          {unread > 0 && (
            <span aria-hidden className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-card" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-bold">Notifications</h2>
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', unread > 0 ? 'bg-info-muted text-info' : 'bg-secondary text-muted-foreground')}>
            {unread > 0 ? `${unread} unread` : 'All read'}
          </span>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {isPending ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground" role="status">Loading…</p>
          ) : isError ? (
            <div className="px-4 py-6 text-center text-sm">
              <p className="text-destructive">Could not load notifications.</p>
              <button type="button" className="mt-2 min-h-11 font-bold text-info" onClick={() => void refetch()}>
                Try again
              </button>
            </div>
          ) : recent.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">You have no notifications yet.</p>
          ) : (
            <ul>
              {recent.map((n) => (
                <li key={n.id} className="border-b border-border last:border-0">
                  <Link
                    href={n.type === 'vendor_message' ? ROUTES.messages : ROUTES.notifications}
                    className={cn('block min-h-11 px-4 py-3 text-sm hover:bg-secondary', n.read_at === null && 'bg-info-muted/60')}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <b className="line-clamp-1">{n.content.title}</b>
                      <time className="shrink-0 text-xs text-muted-foreground" dateTime={n.created_at}>
                        {formatRelativeTime(n.created_at)}
                      </time>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-muted-foreground">{n.content.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link href={ROUTES.notifications} className="flex min-h-11 items-center justify-center border-t border-border text-sm font-bold text-info hover:underline">
          All notifications
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
