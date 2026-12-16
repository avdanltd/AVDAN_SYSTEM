'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart2, ChevronDown, LayoutDashboard, LogOut, Moon, Navigation, Package, Sun, User, Warehouse, WifiOff } from 'lucide-react'

import {
  AlertPill,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Notice,
  SignOutDialog,
  WorkspaceShell,
  useAlertChime,
  useOnline,
  useThemeSwitch,
  useTitleFlash,
} from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { useAttention } from '@/modules/attention/hooks/use-attention'
import { useLogout } from '@/modules/auth/hooks/use-logout'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useMyHub } from '@/modules/profile/hooks/use-my-hub'
import { hubGate } from '@/modules/hub/lib/hub-errors'

const SOUND_KEY = 'avdan-hub-parcel-sound'
const ICON_BUTTON = 'grid h-11 w-11 shrink-0 place-items-center rounded-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground'

function initials(name: string | null | undefined): string {
  return (name ?? 'H').split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

/** The menu entry a path belongs under: order detail and QA sit under Orders. */
function activeHref(pathname: string): string | null {
  if (pathname.startsWith(`${ROUTES.orders}/`)) return ROUTES.orders
  return pathname
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { user } = useSession()
  const { data: hub, error: hubError } = useMyHub()
  const { data: attention } = useAttention()
  const { mutate: logout, isPending } = useLogout()
  const [signOutOpen, setSignOutOpen] = useState(false)
  const theme = useThemeSwitch()
  const online = useOnline()

  const gated = hubGate(hubError) !== null
  const waiting = gated ? 0 : (attention?.orders ?? 0)
  const { soundOn, toggle: toggleSound } = useAlertChime({ active: waiting > 0, storageKey: SOUND_KEY })
  useTitleFlash(waiting, 'NEW PARCEL')

  const hubName = gated ? 'Agent Hub' : (hub?.name ?? 'Agent Hub')
  const themeLabel = theme.dark ? 'Switch to light theme' : 'Switch to dark theme'
  const ThemeIcon = theme.dark ? Sun : Moon

  const alert = {
    count: waiting,
    label: 'New parcel',
    ariaLabel: `${waiting} parcel${waiting === 1 ? '' : 's'} needing attention. Open.`,
    href: `${ROUTES.incoming}#attention`,
    linkAs: Link,
    soundOn,
    onToggleSound: toggleSound,
  }

  return (
    <>
      <WorkspaceShell
        productName="Agent Hub"
        productNote="Operations portal"
        homeHref={ROUTES.home}
        linkAs={Link}
        activeHref={activeHref(pathname)}
        nav={[
          { label: 'Dashboard', href: ROUTES.home, icon: LayoutDashboard },
          { label: 'Incoming', href: ROUTES.incoming, icon: Navigation },
          { label: 'Orders', href: ROUTES.orders, icon: Package, count: waiting },
          { label: 'Analytics', href: ROUTES.analytics, icon: BarChart2 },
          { label: 'Profile', href: ROUTES.profile, icon: User },
        ]}
        sidebarFooter={
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 rounded-[13px] border border-border bg-secondary p-3">
              <Warehouse className="h-5 w-5 shrink-0 text-info" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-bold">{gated ? 'Hub unavailable' : (hub?.name ?? '—')}</span>
                <span className="block text-[11px] text-muted-foreground">{gated ? 'Contact administrator' : 'Assigned hub'}</span>
              </span>
            </div>
            <div className="flex items-center gap-2.5 px-1 py-1">
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-info-muted text-xs font-bold text-info">
                {initials(user?.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-bold">{user?.name ?? '—'}</span>
                <span className="block text-[11px] text-muted-foreground">Hub agent</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-[11px] px-3 text-sm font-bold text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <LogOut className="h-[18px] w-[18px]" aria-hidden />
              Sign out
            </button>
          </div>
        }
        headerStart={
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-info-muted text-info max-sm:hidden">
              <Warehouse className="h-5 w-5" />
            </span>
            <span className="min-w-0 leading-snug">
              <span className="block truncate text-sm font-bold">{hubName}</span>
              <span className="block truncate text-xs text-muted-foreground max-sm:hidden">
                {gated ? 'Access restricted' : 'Receiving & quality control'}
              </span>
            </span>
          </div>
        }
        headerEnd={
          <>
            <AlertPill {...alert} className="max-sm:hidden" />
            <button type="button" onClick={theme.toggle} aria-label={themeLabel} title={themeLabel} className={ICON_BUTTON}>
              <ThemeIcon className="h-5 w-5" aria-hidden />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Account menu" className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-info-muted text-xs font-bold text-info">{initials(user?.name)}</span>
                  <ChevronDown className="h-4 w-4 text-muted-foreground max-sm:hidden" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-2xl">
                <div className="px-2 py-2">
                  <p className="truncate text-sm font-bold">{user?.name ?? '—'}</p>
                  <p className="text-[13px] text-muted-foreground">Hub agent</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="min-h-11 gap-2">
                  <Link href={ROUTES.profile}>
                    <User className="h-4 w-4" aria-hidden />
                    Profile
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
            </DropdownMenu>
          </>
        }
        banner={
          waiting > 0 ? (
            <div className="border-b border-border bg-card px-3 py-1.5 sm:hidden">
              <AlertPill {...alert} />
            </div>
          ) : null
        }
      >
        {!online && (
          <div className="px-7 pt-4 max-sm:px-4">
            <Notice tone="gold" urgent icon={<WifiOff className="h-4 w-4" />}>
              <strong>You&rsquo;re offline.</strong> Reconnect before receiving or submitting an inspection. Changes are disabled.
            </Notice>
          </div>
        )}
        {children}
      </WorkspaceShell>
      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} loading={isPending} onConfirm={() => logout()} />
    </>
  )
}
