'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Bell, Heart, HelpCircle, Moon, Package, Plus, Store, Sun, Truck, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { DeliveryCodeBadge } from '@/modules/orders/components/delivery-code-badge'

/** One entry of the account menu: a link, or an action (sign out, change theme). */
export interface AccountRow {
  key: string
  label: string
  icon: LucideIcon
  href?: string
  action?: 'signout' | 'theme'
  badge?: boolean
}

/** The account menu, in the order the design shows it: who you are, then help and appearance. */
export function accountGroups(isAuthenticated: boolean): AccountRow[][] {
  const who: AccountRow[] = isAuthenticated
    ? [
        { key: 'orders', label: 'Orders', icon: Package, href: ROUTES.orders, badge: true },
        { key: 'wishlist', label: 'Wishlist', icon: Heart, href: ROUTES.wishlist },
        { key: 'following', label: 'Followed stores', icon: Store, href: ROUTES.following },
        { key: 'notifications', label: 'Notifications', icon: Bell, href: ROUTES.notifications },
        { key: 'profile', label: 'Profile', icon: User, href: ROUTES.profile },
        { key: 'signout', label: 'Sign out', icon: User, action: 'signout' },
      ]
    : [
        { key: 'signin', label: 'Sign in', icon: User, href: ROUTES.login },
        { key: 'register', label: 'Create account', icon: Plus, href: ROUTES.register },
      ]
  const rest: AccountRow[] = [
    { key: 'help', label: 'Help', icon: HelpCircle, href: ROUTES.help },
    { key: 'delivery', label: 'Delivery information', icon: Truck, href: ROUTES.delivery },
    { key: 'theme', label: 'Change theme', icon: Moon, action: 'theme' },
  ]
  return [who, rest]
}

/** Light/dark switch for the "Change theme" row; the icon follows the current theme once mounted. */
export function useChangeTheme() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const isDark = mounted && resolvedTheme === 'dark'
  return { isDark, toggle: () => setTheme(isDark ? 'light' : 'dark') }
}

export const rowClass =
  'flex min-h-11 w-full items-center gap-3.5 rounded-lg px-3 text-left text-[0.9375rem] font-bold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground'

/** The rows as a list: used by the phone Menu and Account sheets. */
export function AccountList({ isAuthenticated, onNav, onSignOut }: { isAuthenticated: boolean; onNav: () => void; onSignOut: () => void }) {
  const theme = useChangeTheme()
  return (
    <>
      {accountGroups(isAuthenticated).map((group, gi) => (
        <div key={gi} className={cn('space-y-0.5', gi > 0 && 'mt-2 border-t border-border pt-2')}>
          {group.map((r) => {
            const Icon = r.action === 'theme' ? (theme.isDark ? Sun : Moon) : r.icon
            const inner = (
              <>
                <Icon className="h-[19px] w-[19px] shrink-0" aria-hidden />
                {r.label}
                {r.badge && <DeliveryCodeBadge className="ml-auto" />}
              </>
            )
            if (r.href)
              return (
                <Link key={r.key} href={r.href} onClick={onNav} className={rowClass}>
                  {inner}
                </Link>
              )
            return (
              <button
                key={r.key}
                type="button"
                className={rowClass}
                onClick={() => {
                  if (r.action === 'theme') theme.toggle()
                  else {
                    onNav()
                    onSignOut()
                  }
                }}
              >
                {inner}
              </button>
            )
          })}
        </div>
      ))}
    </>
  )
}
