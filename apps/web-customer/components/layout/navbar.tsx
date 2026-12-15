'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ShoppingCart,
  Menu,
  ChevronDown,
  Home,
  Moon,
  Sun,
  Grid3x3,
  User,
  Heart,
  ChevronRight,
  Store,
  Zap,
  LayoutGrid,
  X,
} from 'lucide-react'

import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  cn,
  ThemeToggle,
  SignOutDialog,
} from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { Brand } from './brand'
import { useSession } from '@/modules/auth/hooks/use-session'
import { NotificationBell } from '@/modules/notifications/components/notification-bell'
import { DeliveryCodeBadge } from '@/modules/orders/components/delivery-code-badge'
import { AccountList, accountGroups, useChangeTheme } from './account-rows'
import { useLogout } from '@/modules/auth/hooks/use-logout'
import { SearchBox } from '@/modules/search/components/search-box'
import { useCartStore } from '@/modules/cart/store/cart.store'
import { CartDrawer } from '@/modules/cart/components/cart-drawer'
import { useCategories } from '@/modules/categories/hooks/use-categories'
import type { Category } from '@/modules/categories/types'
import { nestCategories } from '@/modules/categories/lib/nest'
import { CategoryThumb } from '@/modules/categories/components/category-thumb'

function getUserInitials(name: string | null | undefined): string {
  if (!name) return 'U'
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

const SELL_URL = process.env.NEXT_PUBLIC_VENDOR_URL ?? 'https://vendor.avdanstore.com/register'

const NAV_LINKS: { label: string; href: string; icon?: typeof Zap }[] = [
  { label: "Today's Deals", href: ROUTES.productList('deals'), icon: Zap },
  { label: 'New Arrivals', href: ROUTES.productList('new') },
  { label: 'Best Sellers', href: ROUTES.productList('best') },
  { label: 'Top Vendors', href: ROUTES.vendors },
]

const navItemClass =
  'inline-flex min-h-11 items-center gap-[9px] whitespace-nowrap text-[0.94rem] font-bold tracking-tight text-foreground transition-colors hover:text-info'

function CategoryMegaMenu() {
  const { data: categories } = useCategories()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const nodes = nestCategories(categories)
  const active = nodes.find((n) => n.category.id === activeId) ?? nodes[0]

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(navItemClass, open && 'text-info')}
      >
        <LayoutGrid className="h-[19px] w-[19px] text-info" />
        All Categories
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>

      {open && nodes.length > 0 && (
        <div className="absolute left-0 top-[calc(100%+8px)] z-50 flex h-[min(70dvh,460px)] w-[780px] max-w-[92vw] overflow-hidden rounded-2xl border border-border bg-background shadow-[var(--shadow-modal)]">
          {/* Left rail: every top-level category. Scrolls, so any number of categories fits. */}
          <ul className="w-[250px] shrink-0 space-y-0.5 overflow-y-auto overscroll-contain border-r border-border bg-secondary p-2.5">
            {nodes.map(({ category: cat }) => (
              <li key={cat.id}>
                <Link
                  href={ROUTES.category(cat.slug)}
                  onClick={() => setOpen(false)}
                  onMouseEnter={() => setActiveId(cat.id)}
                  onFocus={() => setActiveId(cat.id)}
                  aria-current={cat.id === active?.category.id ? 'true' : undefined}
                  className={cn(
                    'flex min-h-12 items-center gap-3 rounded-[10px] px-2.5 py-1.5 text-[0.9375rem] font-bold text-foreground transition-colors',
                    cat.id === active?.category.id ? 'bg-background shadow-sm' : 'hover:bg-background/60',
                  )}
                >
                  <CategoryThumb category={cat} />
                  <span className="line-clamp-2 flex-1">{cat.name}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>

          {/* Right pane: the highlighted category and its sub-categories. Wraps and scrolls as it grows. */}
          {active && (
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-3 border-b border-border px-6 py-4">
                <CategoryThumb category={active.category} className="h-14 w-14 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold text-foreground">{active.category.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {active.children.length > 0
                      ? `${active.children.length} ${active.children.length === 1 ? 'sub-category' : 'sub-categories'}`
                      : 'Browse everything in this category'}
                  </p>
                </div>
                <Link
                  href={ROUTES.category(active.category.slug)}
                  onClick={() => setOpen(false)}
                  className="shrink-0 rounded-[11px] bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-90"
                >
                  Shop all
                </Link>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain p-4">
                <div className="grid grid-cols-[repeat(auto-fill,220px)] gap-x-4 gap-y-0.5">
                  {active.children.map((sub) => (
                    <Link
                      key={sub.id}
                      href={ROUTES.category(sub.slug)}
                      onClick={() => setOpen(false)}
                      className="flex min-h-11 items-center rounded-[10px] px-3 text-[0.9375rem] text-foreground transition-colors hover:bg-secondary hover:text-info"
                    >
                      <span className="line-clamp-2">{sub.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
              <Link
                href={ROUTES.products}
                onClick={() => setOpen(false)}
                className="border-t border-border px-6 py-3 text-[0.9375rem] font-bold text-info hover:underline"
              >
                Shop all products
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MobileCategoryItem({
  category,
  subs,
  onNav,
}: {
  category: Category
  subs: Category[]
  onNav?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <div className="flex items-center rounded-md transition-colors hover:bg-secondary">
        <Link
          href={ROUTES.category(category.slug)}
          onClick={onNav}
          className="flex flex-1 items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <CategoryThumb category={category} className="h-8 w-8" />
          {category.name}
        </Link>
        {subs.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={`${open ? 'Hide' : 'Show'} ${category.name} sub-categories`}
            className="rounded-md p-2 text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
          </button>
        )}
      </div>
      {open &&
        subs.map((sub) => (
          <Link
            key={sub.id}
            href={ROUTES.category(sub.slug)}
            onClick={onNav}
            className="block rounded-md py-2 pl-10 pr-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {sub.name}
          </Link>
        ))}
    </div>
  )
}

interface MobileNavProps {
  isAuthenticated: boolean
  user: { name: string | null; email: string | null; phone: string | null } | null
  onNav: () => void
  onLogout: () => void
  isPending: boolean
}

const menuLinkClass =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-bold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground'

function MobileNav({ isAuthenticated, onNav, onLogout }: MobileNavProps) {
  const { data: categories } = useCategories()
  const [catsOpen, setCatsOpen] = useState(false)

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center justify-between border-b border-border px-5">
        <SheetTitle className="text-[1.3rem] font-bold tracking-[-0.02em]">Menu</SheetTitle>
        <SheetClose
          aria-label="Close menu"
          className="grid h-11 w-11 place-items-center rounded-full text-foreground transition-colors hover:bg-accent"
        >
          <X className="h-5 w-5" />
        </SheetClose>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        <div>
          <button
            type="button"
            aria-expanded={catsOpen}
            onClick={() => setCatsOpen((v) => !v)}
            className={cn(menuLinkClass, 'w-full')}
          >
            <LayoutGrid className="h-[18px] w-[18px]" /> All Categories
            <ChevronDown className={cn('ml-auto h-4 w-4 transition-transform', catsOpen && 'rotate-180')} />
          </button>
          {catsOpen && categories && (
            <div className="pb-1 pl-2">
              {nestCategories(categories).map(({ category, children }) => (
                <MobileCategoryItem key={category.id} category={category} subs={children} onNav={onNav} />
              ))}
              <Link href={ROUTES.categories} onClick={onNav} className="block px-3 py-2.5 text-sm font-bold text-primary">
                View all categories →
              </Link>
            </div>
          )}
        </div>

        {NAV_LINKS.map(({ label, href, icon: Icon }) => (
          <Link key={label} href={href} onClick={onNav} className={menuLinkClass}>
            {Icon && <Icon className="h-[18px] w-[18px] text-[#f59e0b]" aria-hidden />}
            {label}
          </Link>
        ))}
        <a href={SELL_URL} onClick={onNav} className={menuLinkClass}>
          <Store className="h-[18px] w-[18px]" /> Sell on AVDAN
        </a>
        <div className="mt-2 border-t border-border pt-2">
          <AccountList isAuthenticated={isAuthenticated} onNav={onNav} onSignOut={onLogout} />
        </div>
      </nav>
    </div>
  )
}

/** The desktop account menu: the same rows as the phone Account sheet. */
function AccountDropdown({ isAuthenticated, onSignOut }: { isAuthenticated: boolean; onSignOut: () => void }) {
  const theme = useChangeTheme()
  return (
    <DropdownMenuContent align="end" className="w-64 rounded-2xl p-2">
      {accountGroups(isAuthenticated).map((group, gi) => (
        <div key={gi}>
          {gi > 0 && <DropdownMenuSeparator />}
          {group.map((r) => {
            const Icon = r.action === 'theme' ? (theme.isDark ? Sun : Moon) : r.icon
            const inner = (
              <>
                <Icon className="h-[19px] w-[19px] shrink-0" aria-hidden />
                {r.label}
                {r.badge && <DeliveryCodeBadge className="ml-auto" />}
              </>
            )
            return r.href ? (
              <DropdownMenuItem key={r.key} asChild className="min-h-11 gap-0 font-bold">
                <Link href={r.href} className="flex w-full items-center gap-3.5">
                  {inner}
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                key={r.key}
                className="min-h-11 gap-3.5 font-bold"
                onSelect={(e) => {
                  if (r.action === 'theme') theme.toggle()
                  else {
                    e.preventDefault()
                    onSignOut()
                  }
                }}
              >
                {inner}
              </DropdownMenuItem>
            )
          })}
        </div>
      ))}
    </DropdownMenuContent>
  )
}

export function Navbar() {
  const { user, isAuthenticated } = useSession()
  const { mutate: logout, isPending } = useLogout()
  const pathname = usePathname()
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const persistedItemCount = useCartStore((s) => s.itemCount())
  // The cart store persists to localStorage, which isn't available during SSR, so the server
  // renders 0 and the client rehydrates a different value. Gate on `mounted` to avoid a
  // hydration mismatch on the badge.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const itemCount = mounted ? persistedItemCount : 0

  const cartBadge =
    itemCount > 0 ? (
      <span className="absolute -right-2 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-accent px-1 text-[11px] font-bold leading-none text-brand-accent-foreground">
        {itemCount > 99 ? '99+' : itemCount}
      </span>
    ) : null

  const iconBtn =
    'relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent hover:text-accent-foreground'

  const tab = (href: string, label: string, Icon: typeof Home, extra?: React.ReactNode) => {
    const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
    return (
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative flex flex-col items-center justify-center gap-1 text-xs font-bold tracking-tight',
          active ? 'text-info' : 'text-muted-foreground',
        )}
      >
        {active && <span className="absolute left-1/2 top-0 h-[3px] w-[30px] -translate-x-1/2 rounded-b bg-info" />}
        <span className="relative">
          <Icon className="h-[22px] w-[22px]" />
          {extra}
        </span>
        {label}
      </Link>
    )
  }

  return (
    <>
      <header className="relative z-40 w-full border-b border-border bg-background">
        <div className="avdan-wrap">
          <div className="grid grid-cols-[44px_auto_1fr] items-center gap-x-3 gap-y-3 py-3 md:flex md:min-h-[76px] md:gap-5 md:py-0 lg:min-h-[84px] lg:gap-[clamp(26px,4vw,66px)]">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button type="button" aria-label="Open menu" className={cn(iconBtn, 'rounded-full bg-secondary lg:hidden')}>
                  <Menu className="h-6 w-6" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" hideClose className="w-80 max-w-[88vw] p-0">
                <MobileNav
                  isAuthenticated={isAuthenticated}
                  user={user}
                  onNav={() => setMobileOpen(false)}
                  onLogout={() => {
                    setMobileOpen(false)
                    setSignOutOpen(true)
                  }}
                  isPending={isPending}
                />
              </SheetContent>
            </Sheet>

            <Link href={ROUTES.home} className="inline-flex min-h-11 shrink-0 items-center" aria-label="AVDAN home">
              <Brand />
            </Link>

            <div className="order-last col-span-3 flex md:order-none md:flex-1">
              <SearchBox />
            </div>

            <div className="col-start-3 row-start-1 flex items-center gap-2 justify-self-end md:gap-1 lg:gap-2">
              <ThemeToggle className="h-11 w-11 rounded-full bg-secondary" />
              <span className="mx-1 hidden h-6 w-px bg-border lg:block" />

              {isAuthenticated ? (
                <div className="hidden lg:block">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Account menu"
                        className="relative flex min-h-11 items-center gap-2 rounded-lg px-2 text-[0.9375rem] font-bold text-foreground transition-colors hover:bg-accent"
                      >
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
                            {getUserInitials(user?.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="max-w-24 truncate">{user?.name?.split(' ')[0] ?? 'Account'}</span>
                        <ChevronDown className="h-4 w-4" />
                        <DeliveryCodeBadge showCount={false} className="absolute right-0 top-0" />
                      </button>
                    </DropdownMenuTrigger>
                    <AccountDropdown isAuthenticated onSignOut={() => setSignOutOpen(true)} />
                  </DropdownMenu>
                </div>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Account menu"
                      className="hidden min-h-11 items-center gap-2 rounded-lg px-2 text-[0.9375rem] font-bold text-foreground transition-colors hover:bg-accent lg:flex"
                    >
                      <User className="h-[21px] w-[21px]" />
                      Account
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <AccountDropdown isAuthenticated={false} onSignOut={() => undefined} />
                </DropdownMenu>
              )}

              {isAuthenticated && (
                <span className="md:inline-flex">
                  <NotificationBell />
                </span>
              )}

              <Link href={ROUTES.wishlist} aria-label="Wishlist" className={cn(iconBtn, 'hidden lg:inline-flex')}>
                <Heart className="h-[23px] w-[23px]" />
              </Link>

              <button
                type="button"
                aria-label={`Cart${itemCount > 0 ? `, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}` : ''}`}
                onClick={() => setCartOpen(true)}
                className="relative flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-1 text-[0.9375rem] font-bold text-foreground transition-colors hover:bg-accent lg:px-2"
              >
                <span className="relative">
                  <ShoppingCart className="h-[23px] w-[23px]" />
                  {cartBadge}
                </span>
                <span className="hidden lg:inline">Cart</span>
              </button>
            </div>
          </div>
        </div>

        {/* Second row: desktop navigation */}
        <div className="hidden border-t border-border lg:block">
          <nav aria-label="Marketplace" className="avdan-wrap flex min-h-[54px] items-center gap-[clamp(25px,3vw,52px)]">
            <CategoryMegaMenu />
            <span className="-mx-2.5 h-6 w-px bg-border" />
            {NAV_LINKS.map((l) => (
              <Link key={l.label} href={l.href} className={navItemClass}>
                {l.icon && <l.icon className="h-[17px] w-[17px] text-[#ffac1c]" />}
                {l.label}
              </Link>
            ))}
            <a href={SELL_URL} className={cn(navItemClass, 'ml-auto text-info')}>
              <Store className="h-[19px] w-[19px]" /> Sell on AVDAN
            </a>
          </nav>
        </div>
      </header>

      {/* Phone bottom bar: five tabs */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 z-30 grid h-[calc(69px+env(safe-area-inset-bottom))] w-full grid-cols-5 border-t border-border bg-background px-0.5 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(18,37,72,0.03)] md:hidden"
      >
        {tab(ROUTES.home, 'Home', Home)}
        {tab(ROUTES.categories, 'Categories', Grid3x3)}
        <button
          type="button"
          aria-label={`Cart${itemCount > 0 ? `, ${itemCount} items` : ''}`}
          onClick={() => setCartOpen(true)}
          className="relative flex flex-col items-center justify-center gap-1 text-xs font-bold tracking-tight text-muted-foreground"
        >
          <span className="relative">
            <ShoppingCart className="h-[22px] w-[22px]" />
            {cartBadge}
          </span>
          Cart
        </button>
        {tab(ROUTES.wishlist, 'Wishlist', Heart)}
        <button
          type="button"
          aria-label="Account"
          onClick={() => setAccountOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-xs font-bold tracking-tight text-muted-foreground"
        >
          <User className="h-[22px] w-[22px]" />
          Account
        </button>
      </nav>

      <Sheet open={accountOpen} onOpenChange={setAccountOpen}>
        <SheetContent side="bottom" hideClose className="max-h-[88dvh] overflow-y-auto rounded-t-3xl p-0">
          <div className="flex h-[64px] items-center justify-between border-b border-border px-5">
            <SheetTitle className="text-[1.3rem] font-bold tracking-[-0.02em]">Account</SheetTitle>
            <SheetClose aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full hover:bg-accent">
              <X className="h-5 w-5" />
            </SheetClose>
          </div>
          <div className="px-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2">
            <AccountList
              isAuthenticated={isAuthenticated}
              onNav={() => setAccountOpen(false)}
              onSignOut={() => setSignOutOpen(true)}
            />
          </div>
        </SheetContent>
      </Sheet>
      <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />
      <SignOutDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        loading={isPending}
        onConfirm={() => logout()}
      />
    </>
  )
}
