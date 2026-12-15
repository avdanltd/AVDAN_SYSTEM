'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Menu, MoreHorizontal, Moon, Sun, Volume2, VolumeX, LogOut, User as UserIcon, ShoppingBag, Store } from 'lucide-react'

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
  SignOutDialog,
  useAlertChime,
} from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useLogout } from '@/modules/auth/hooks/use-logout'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import { BrandMark, badgeCount, useVendorAccount } from '@/components/ui-vendor'
import { NotificationsBell } from '@/components/shell/notifications-bell'
import { StoreStatusPill } from '@/components/shell/store-status-pill'
import { SidebarContent } from './sidebar'

const SOUND_KEY = 'avdan-vendor-order-sound'

function initials(name: string | null | undefined): string {
  if (!name) return 'V'
  return name.split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

/**
 * Light/dark switch. The shared ThemeProvider (next-themes) owns the real state: it reads the
 * 'theme' localStorage key and the storage event, so writing both here switches it without this
 * app depending on next-themes directly.
 */
function useThemeSwitch() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const read = () => setDark(root.getAttribute('data-theme') === 'dark')
    read()
    const observer = new MutationObserver(read)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  const toggle = () => {
    const next = dark ? 'light' : 'dark'
    try {
      window.localStorage.setItem('theme', next)
    } catch {
      /* the choice just will not persist */
    }
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: next }))
  }
  return { dark, toggle }
}

/** Flashes the tab title while orders wait, so a background tab still draws attention. */
function useTitleFlash(count: number) {
  useEffect(() => {
    if (count <= 0) return
    const original = document.title
    let on = false
    const id = window.setInterval(() => {
      on = !on
      document.title = on ? `(${count}) NEW ORDER!` : original
    }, 1_000)
    return () => {
      window.clearInterval(id)
      document.title = original
    }
  }, [count])
}

export function Navbar() {
  const { user } = useSession()
  const { vendor, isActive } = useVendorAccount()
  const { data: attention } = useAttention()
  const { mutate: logout, isPending } = useLogout()
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const theme = useThemeSwitch()

  const orders = isActive ? (attention?.orders ?? 0) : 0
  const { soundOn, toggle: toggleSound } = useAlertChime({ active: orders > 0, storageKey: SOUND_KEY })
  useTitleFlash(orders)
  const newOrders = badgeCount(orders)
  const storeName = vendor?.name ?? 'Your store'

  const SoundIcon = soundOn ? Volume2 : VolumeX
  const ThemeIcon = theme.dark ? Sun : Moon

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card">
      <div className="mx-auto flex min-h-[68px] w-full max-w-[1376px] items-center justify-between gap-2 px-[clamp(12px,2.3vw,36px)] py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 lg:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(18rem,86vw)] bg-card p-0" aria-describedby="vendor-nav-desc">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SheetDescription id="vendor-nav-desc" className="sr-only">
                Vendor portal pages
              </SheetDescription>
              <SidebarContent onNav={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="flex min-w-0 items-center gap-3">
            <Link href={ROUTES.home} className="sm:hidden" aria-label="AVDAN vendor dashboard">
              <BrandMark />
            </Link>
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#122e72] text-[#ffca60] max-sm:hidden">
              <Store className="h-5 w-5" />
            </span>
            <div className="min-w-0 max-sm:hidden">
              <p className="truncate text-sm font-bold leading-tight">{storeName}</p>
              <p className="text-[13px] leading-tight text-muted-foreground">Vendor portal</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {newOrders && (
            <Link
              href={ROUTES.orders}
              aria-label={`New orders: ${newOrders} waiting. Open orders.`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-destructive px-3 text-sm font-bold text-destructive-foreground motion-safe:animate-pulse"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden />
              <span>
                New <span className="max-sm:sr-only">orders </span>
              </span>
              <span className="tnum rounded-full bg-white/25 px-1.5">{newOrders}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Order sound is on. Mute it.' : 'Order sound is off. Turn it on.'}
            className="grid h-11 w-11 place-items-center rounded-xl hover:bg-info-muted hover:text-info max-sm:hidden"
          >
            <SoundIcon className="h-5 w-5" aria-hidden />
          </button>

          <StoreStatusPill />

          <span aria-hidden className="mx-1 h-6 w-px bg-border max-sm:hidden" />

          <button
            type="button"
            onClick={theme.toggle}
            aria-label={theme.dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="grid h-11 w-11 place-items-center rounded-xl hover:bg-info-muted hover:text-info max-sm:hidden"
          >
            <ThemeIcon className="h-5 w-5" aria-hidden />
          </button>

          <NotificationsBell />

          {/* Wide screens: avatar menu. Phones: a More menu that also holds sound and theme. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="grid h-11 w-11 place-items-center rounded-full max-sm:hidden"
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-info-muted text-xs font-bold text-info">
                  {initials(user?.name)}
                </span>
              </button>
            </DropdownMenuTrigger>
            <AccountMenuContent
              name={user?.name}
              store={vendor?.name}
              onSignOut={() => setSignOutOpen(true)}
              pending={isPending}
            />
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More controls" className="grid h-11 w-11 place-items-center rounded-xl hover:bg-info-muted sm:hidden">
                <MoreHorizontal className="h-5 w-5" aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <AccountMenuContent
              name={user?.name}
              store={vendor?.name}
              onSignOut={() => setSignOutOpen(true)}
              pending={isPending}
              extras={
                <>
                  <DropdownMenuItem className="min-h-11 gap-2" onSelect={toggleSound}>
                    <SoundIcon className="h-4 w-4" aria-hidden />
                    {soundOn ? 'Mute alerts' : 'Turn sound on'}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-11 gap-2" onSelect={theme.toggle}>
                    <ThemeIcon className="h-4 w-4" aria-hidden />
                    {theme.dark ? 'Light theme' : 'Dark theme'}
                  </DropdownMenuItem>
                </>
              }
            />
          </DropdownMenu>
        </div>
      </div>

      <SignOutDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        loading={isPending}
        onConfirm={() => logout()}
      />
    </header>
  )
}

function AccountMenuContent({
  name,
  store,
  onSignOut,
  pending,
  extras,
}: {
  name?: string | null
  store?: string
  onSignOut: () => void
  pending: boolean
  extras?: React.ReactNode
}) {
  return (
    <DropdownMenuContent align="end" className="w-60 rounded-2xl">
      <div className="px-2 py-2">
        <p className="truncate text-sm font-bold">{name ?? '—'}</p>
        {store && <p className="truncate text-[13px] text-muted-foreground">{store}</p>}
      </div>
      <DropdownMenuSeparator />
      {extras}
      <DropdownMenuItem asChild className="min-h-11 gap-2">
        <Link href={ROUTES.profile}>
          <UserIcon className="h-4 w-4" aria-hidden />
          My profile
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={onSignOut}
        disabled={pending}
        className="min-h-11 gap-2 text-destructive focus:text-destructive"
      >
        <LogOut className="h-4 w-4" aria-hidden />
        {pending ? 'Signing out…' : 'Sign out'}
      </DropdownMenuItem>
    </DropdownMenuContent>
  )
}
