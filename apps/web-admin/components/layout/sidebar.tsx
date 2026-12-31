'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight } from 'lucide-react'

import { BrandMark, badgeCount, cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import { initials, roleLabel } from './account'
import { locate, navGroups } from './nav-items'

/** Menu used by the fixed sidebar and by the drawer on tablets and phones. */
export function SidebarContent({ onNav }: { onNav?: () => void }) {
  const pathname = usePathname()
  const { data: attention } = useAttention()
  const { user } = useSession()
  const permissions = user?.permissions ?? []
  const current = locate(pathname).current?.href

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Link href={ROUTES.home} onClick={onNav} className="flex min-h-[88px] items-center gap-2.5 border-b border-border px-3">
        <BrandMark />
        <span className="min-w-0 leading-snug">
          <span className="block text-[13px] font-bold">Admin</span>
          <span className="block text-[11px] text-muted-foreground">Operations workspace</span>
        </span>
      </Link>

      <nav aria-label="Primary" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3 [scrollbar-width:thin]">
        {navGroups.map((group) => (
          <div key={group.heading} className="mb-3">
            <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{group.heading}</p>
            <ul className="flex flex-col gap-0.5">
              {group.items
                .filter((item) => permissions.includes(item.permission))
                .map((item) => {
                  const Icon = item.icon
                  const active = current === item.href
                  const count = item.attention ? (attention?.[item.attention] ?? 0) : 0
                  const badge = badgeCount(count)
                  // Red when the role can act on the queue; grey when it can only look.
                  const canAct = permissions.includes(item.permission.replace(':view', ':edit'))
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNav}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'relative flex min-h-11 items-center gap-2.5 rounded-[9px] px-2.5 text-[13px] font-bold transition-colors focus-visible:-outline-offset-2',
                          active
                            ? 'bg-info-muted text-info before:absolute before:-left-1 before:h-6 before:w-[3px] before:rounded before:bg-primary'
                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                        )}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        {badge && (
                          <span
                            className={cn(
                              'tnum rounded-full px-[7px] py-0.5 text-[11px] font-bold',
                              canAct ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-muted-foreground',
                            )}
                            aria-label={canAct ? `${badge} waiting for action` : `${badge} in this queue`}
                          >
                            {badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </nav>

      <Link
        href={ROUTES.profile}
        onClick={onNav}
        className="flex min-h-[72px] items-center gap-2.5 border-t border-border px-3 hover:bg-secondary focus-visible:-outline-offset-2"
      >
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-info-muted text-xs font-bold text-info">
          {initials(user?.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{user?.name ?? '—'}</span>
          <span className="block text-xs text-muted-foreground">{roleLabel(user?.role)}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[222px] border-r border-border bg-card lg:block">
      <SidebarContent />
    </aside>
  )
}
