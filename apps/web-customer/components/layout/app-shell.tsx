import { Navbar } from './navbar'
import { Footer } from './footer'

interface AppShellProps {
  children: React.ReactNode
  fullWidth?: boolean
}

export function AppShell({ children, fullWidth }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1 pb-[calc(69px+env(safe-area-inset-bottom))] md:pb-0">
        {fullWidth ? (
          children
        ) : (
          <div className="avdan-wrap py-8">{children}</div>
        )}
      </main>
      <Footer />
    </div>
  )
}
