import { Sidebar } from './sidebar'
import { Navbar } from './navbar'
import { ShellStrips } from '@/components/shell/shell-strips'

/**
 * Fixed 222px sidebar from 1024px up, sticky top bar, then the strips (rejected products, payout
 * reminder, enable-sound) above the page. Pages scroll with the document, so scroll position and
 * focus behave normally across navigation.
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
      <div className="lg:ml-[222px]">
        <Navbar />
        <div className="mx-auto w-full max-w-[1376px] px-[clamp(12px,2.3vw,36px)] pb-14 pt-5 max-sm:pt-4">
          <ShellStrips />
          <main id="main" tabIndex={-1} className="mt-4 outline-none first:mt-0">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
