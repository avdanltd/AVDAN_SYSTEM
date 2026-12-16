'use client'

import { useState, type ComponentType, type ReactNode } from 'react'
import { Menu } from 'lucide-react'

import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '../ui/sheet'
import { badgeCount } from '../../lib/money'
import { cn } from '../../lib/utils'
import { BrandMark } from './brand'

export interface WorkspaceNavItem {
  label: string
  href: string
  icon: ComponentType<{ className?: string }>
  /** Items waiting for a person; hidden at zero, capped at 99+. */
  count?: number
}

type ShellLink = ComponentType<{
  href: string
  className?: string
  children?: ReactNode
  onClick?: () => void
  'aria-current'?: 'page'
}>

/**
 * Signed-in workspace: a fixed 222px sidebar from 1024px up, a drawer below it, a sticky header.
 * Pages scroll with the document, so scroll position and focus behave normally.
 */
export function WorkspaceShell({
  productName,
  productNote,
  homeHref,
  linkAs: LinkAs,
  nav,
  activeHref,
  sidebarFooter,
  headerStart,
  headerEnd,
  banner,
  children,
}: {
  productName: string
  productNote: string
  homeHref: string
  linkAs: ShellLink
  nav: WorkspaceNavItem[]
  activeHref: string | null
  sidebarFooter?: ReactNode
  headerStart?: ReactNode
  headerEnd?: ReactNode
  /** A strip that sticks under the header (e.g. the phone alert pill). */
  banner?: ReactNode
  children: ReactNode
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <LinkAs href={homeHref} onClick={() => setDrawerOpen(false)} className="flex min-h-[88px] items-center gap-2 border-b border-border px-2.5">
        <BrandMark />
        <span className="min-w-0 leading-snug">
          <span className="block text-[13px] font-bold">{productName}</span>
          <span className="block text-[11px] text-muted-foreground">{productNote}</span>
        </span>
      </LinkAs>
      <nav aria-label="Primary" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-4">
        <ul className="flex flex-col gap-1">
          {nav.map((item) => {
            const Icon = item.icon
            const active = activeHref === item.href
            const badge = badgeCount(item.count)
            return (
              <li key={item.href}>
                <LinkAs
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-12 items-center gap-2.5 rounded-[11px] px-3 text-sm font-bold transition-colors focus-visible:-outline-offset-2',
                    active
                      ? 'bg-info-muted text-info shadow-[inset_3px_0_hsl(var(--primary))]'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {badge && (
                    <span className="tnum min-w-[21px] rounded-full bg-[#b52838] px-1.5 py-0.5 text-center text-[11px] font-bold text-white">
                      {badge}
                      <span className="sr-only"> waiting for action</span>
                    </span>
                  )}
                </LinkAs>
              </li>
            )
          })}
        </ul>
      </nav>
      {sidebarFooter && <div className="border-t border-border p-3">{sidebarFooter}</div>}
    </div>
  )

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[222px] border-r border-border bg-card lg:block">{sidebar}</aside>
      <div className="min-w-0 lg:ml-[222px]">
        <div className="sticky top-0 z-20">
          <header className="flex min-h-[76px] items-center justify-between gap-3 border-b border-border bg-card px-7 py-2 max-lg:min-h-[70px] max-lg:px-5 max-sm:min-h-[62px] max-sm:gap-1 max-sm:px-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger asChild>
                  <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-[11px] text-muted-foreground hover:bg-secondary lg:hidden" aria-label="Open navigation">
                    <Menu className="h-5 w-5" aria-hidden />
                  </button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[min(290px,88vw)] overflow-hidden bg-card p-0">
                  <SheetTitle className="sr-only">Navigation</SheetTitle>
                  <SheetDescription className="sr-only">{productName} pages</SheetDescription>
                  {sidebar}
                </SheetContent>
              </Sheet>
              {headerStart}
            </div>
            <div className="flex shrink-0 items-center gap-1">{headerEnd}</div>
          </header>
          {banner}
        </div>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1376px] pb-12 outline-none">
          {children}
        </main>
      </div>
    </div>
  )
}
