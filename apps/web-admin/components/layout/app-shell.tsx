import { Sidebar } from './sidebar'
import { Navbar } from './navbar'
import { OfflineNotice } from '@/components/common/offline-notice'

/**
 * Fixed 222px sidebar from 1024px up, a drawer below it, sticky header. Pages scroll with the
 * document, so scroll position and focus behave normally across navigation.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="min-w-0 lg:ml-[222px]">
        <Navbar />
        {/* overflow-x-auto: a page not yet redesigned may be wider than a phone; it scrolls here, not the header. */}
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1376px] overflow-x-auto pb-12 outline-none">
          <OfflineNotice />
          {children}
        </main>
      </div>
    </div>
  )
}
