'use client'

import Link from 'next/link'
import { Bell } from 'lucide-react'

import { badgeCount, cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useUnreadCount } from '../hooks/use-notifications'

/** Top-bar bell: jingles and shows a red count while there are unread notifications
 * (new users joining, and anything else addressed to the admin). */
export function NotificationBell() {
  const { data } = useUnreadCount()
  const badge = badgeCount(data)
  return (
    <Link
      href={ROUTES.notifications}
      aria-label={badge ? `Notifications, ${badge} unread` : 'Notifications'}
      className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      <Bell className={cn('h-5 w-5', badge && 'avdan-animate-bell-ring text-info')} aria-hidden />
      {badge && (
        <span className="absolute right-0.5 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full border-2 border-card bg-destructive px-0.5 text-[10px] font-bold leading-none text-destructive-foreground">
          {badge}
        </span>
      )}
    </Link>
  )
}
