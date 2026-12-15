'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Boxes,
  CircleHelp,
  GitBranch,
  LayoutDashboard,
  MessageSquare,
  Package,
  ShoppingBag,
  TrendingUp,
  User,
} from 'lucide-react'

import { cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import type { Attention } from '@/modules/attention/services/attention.service'
import { BrandMark, badgeCount } from '@/components/ui-vendor'

interface NavItem {
  label: string
  href: string
  icon: typeof LayoutDashboard
  attention?: keyof Attention
}

/** Eight destinations, selling actions first, then store setup. */
export const navGroups: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Dashboard', href: ROUTES.home, icon: LayoutDashboard },
      { label: 'Orders', href: ROUTES.orders, icon: ShoppingBag, attention: 'orders' },
      { label: 'Products', href: ROUTES.products, icon: Package, attention: 'products' },
      { label: 'Inventory', href: ROUTES.inventory, icon: Boxes },
      { label: 'Earnings', href: ROUTES.earnings, icon: TrendingUp },
    ],
  },
  {
    heading: 'Store',
    items: [
      { label: 'Messages', href: ROUTES.messages, icon: MessageSquare, attention: 'messages' },
      { label: 'Branches', href: ROUTES.branches, icon: GitBranch },
      { label: 'Profile', href: ROUTES.profile, icon: User },
    ],
  },
]

export const navItems = navGroups.flatMap((g) => g.items)

function isCurrent(pathname: string, href: string): boolean {
  return href === ROUTES.home ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

/** Navigation list used by the fixed sidebar and by the mobile sheet. */
export function SidebarContent({ onNav }: { onNav?: () => void }) {
  const pathname = usePathname()
  const { data: attention } = useAttention()

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="mb-2 flex justify-center">
        <Link href={ROUTES.home} onClick={onNav} aria-label="AVDAN vendor dashboard" className="rounded-xl">
          <BrandMark />
        </Link>
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-4 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.heading}>
            <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              {group.heading}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const current = isCurrent(pathname, item.href)
                const waiting = badgeCount(item.attention ? (attention?.[item.attention] ?? 0) : 0)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNav}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition-colors',
                        current ? 'bg-info-muted text-info' : 'text-muted-foreground hover:bg-info-muted hover:text-info',
                      )}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      {waiting && (
                        <span
                          className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1.5 text-[11px] font-bold leading-none text-destructive-foreground"
                          aria-label={`${waiting} waiting for action`}
                        >
                          {waiting}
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

      <hr className="border-border" />
      <Link
        href={`${ROUTES.profile}?section=support`}
        onClick={onNav}
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-info-muted hover:text-info"
      >
        <CircleHelp className="h-[18px] w-[18px]" aria-hidden />
        Help &amp; support
      </Link>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[222px] overflow-y-auto border-r border-border bg-card lg:block">
      <SidebarContent />
    </aside>
  )
}
