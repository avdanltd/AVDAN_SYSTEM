import { Navbar } from './navbar'
import { Footer } from './footer'
import { QuickView } from '@/components/common/quick-view'
import { OfflineBanner } from '@/components/common/offline-banner'
import { SignInPrompt } from '@/components/common/sign-in-prompt'

interface AppShellProps {
  children: React.ReactNode
  fullWidth?: boolean
}

export function AppShell({ children, fullWidth }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1">
        {fullWidth ? (
          children
        ) : (
          <div className="avdan-wrap py-8">{children}</div>
        )}
      </main>
      <Footer />
      <SignInPrompt />
      <QuickView />
      <OfflineBanner />
    </div>
  )
}
