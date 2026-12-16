'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, ChevronRight, LogOut, Menu, Moon, MoreHorizontal, Sun, User as UserIcon, Volume2, VolumeX } from 'lucide-react'

import {
  BrandMark,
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
  useThemeSwitch,
  useTitleFlash,
} from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useLogout } from '@/modules/auth/hooks/use-logout'
import { ActionNeededAlert } from '@/modules/attention/components/action-needed-alert'
import { useAttentionSummary } from '@/modules/attention/hooks/use-attention'
import { NotificationBell } from '@/modules/notifications/components/notification-bell'
import { initials, roleLabel } from './account'
import { locate } from './nav-items'
import { SidebarContent } from './sidebar'

const SOUND_KEY = 'avdan-admin-attention-sound'
const ICON_BUTTON = 'grid h-11 w-11 shrink-0 place-items-center rounded-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground'

export function Navbar() {
  const pathname = usePathname()
  const { user } = useSession()
  const { mutate: logout, isPending } = useLogout()
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const theme = useThemeSwitch()
  const { total } = useAttentionSummary()
  const { soundOn, toggle: toggleSound } = useAlertChime({ active: total > 0, storageKey: SOUND_KEY })
  useTitleFlash(total, 'ACTION NEEDED')

  const { current, page } = locate(pathname)
  const soundLabel = soundOn ? 'Mute alerts' : 'Unmute alerts'
  const themeLabel = theme.dark ? 'Switch to light theme' : 'Switch to dark theme'
  const SoundIcon = soundOn ? Volume2 : VolumeX
  const ThemeIcon = theme.dark ? Sun : Moon

  const menu = (extras?: React.ReactNode) => (
    <DropdownMenuContent align="end" className="w-60 rounded-2xl">
      <div className="px-2 py-2">
        <p className="truncate text-sm font-bold">{user?.name ?? '—'}</p>
        <p className="truncate text-[13px] text-muted-foreground">{roleLabel(user?.role)}</p>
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
        onSelect={() => setSignOutOpen(true)}
        disabled={isPending}
        className="min-h-11 gap-2 text-destructive focus:text-destructive"
      >
        <LogOut className="h-4 w-4" aria-hidden />
        {isPending ? 'Signing out…' : 'Sign out'}
      </DropdownMenuItem>
    </DropdownMenuContent>
  )

  return (
    <header className="sticky top-0 z-20 flex min-h-[70px] items-center justify-between gap-3 border-b border-border bg-card px-6 py-2 max-lg:min-h-16 max-lg:px-4 max-sm:gap-1 max-sm:px-2">
      <div className="flex min-w-0 items-center gap-1">
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <button type="button" className={`${ICON_BUTTON} lg:hidden`} aria-label="Open navigation">
              <Menu className="h-5 w-5" aria-hidden />
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(290px,88vw)] overflow-hidden bg-card p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">Admin pages</SheetDescription>
            <SidebarContent onNav={() => setDrawerOpen(false)} />
          </SheetContent>
        </Sheet>

        <Link href={ROUTES.home} className="flex items-center gap-2 lg:hidden" aria-label="AVDAN Admin dashboard">
          <BrandMark />
          <span className="text-xs font-bold max-[359px]:hidden">Admin</span>
        </Link>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground max-lg:hidden">
          <span>Operations</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {current && current.label !== page && (
            <>
              <Link href={current.href} className="font-bold text-info hover:underline">
                {current.label}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </>
          )}
          <span aria-current="page" className="truncate font-bold text-foreground">
            {page}
          </span>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <ActionNeededAlert />
        <button type="button" onClick={toggleSound} aria-label={soundLabel} title={soundLabel} className={`${ICON_BUTTON} max-sm:hidden`}>
          <SoundIcon className="h-5 w-5" aria-hidden />
        </button>
        <NotificationBell />
        <button type="button" onClick={theme.toggle} aria-label={themeLabel} title={themeLabel} className={`${ICON_BUTTON} max-sm:hidden`}>
          <ThemeIcon className="h-5 w-5" aria-hidden />
        </button>

        {/* Wider screens: avatar menu. Phones: one More menu that also holds sound and theme. */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Account menu" className="flex min-h-11 items-center gap-1.5 rounded-full p-1 max-sm:hidden">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-info-muted text-xs font-bold text-info">{initials(user?.name)}</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          {menu()}
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="More controls" className={`${ICON_BUTTON} sm:hidden`}>
              <MoreHorizontal className="h-5 w-5" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          {menu(
            <>
              <DropdownMenuItem className="min-h-11 gap-2" onSelect={toggleSound}>
                <SoundIcon className="h-4 w-4" aria-hidden />
                {soundLabel}
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-11 gap-2" onSelect={theme.toggle}>
                <ThemeIcon className="h-4 w-4" aria-hidden />
                {theme.dark ? 'Light theme' : 'Dark theme'}
              </DropdownMenuItem>
            </>,
          )}
        </DropdownMenu>
      </div>

      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} loading={isPending} onConfirm={() => logout()} />
    </header>
  )
}
