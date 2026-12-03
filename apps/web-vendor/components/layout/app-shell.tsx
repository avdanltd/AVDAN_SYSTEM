import { Sidebar } from './sidebar'
import { Navbar } from './navbar'
import { RejectedProductAlert } from '@/modules/attention/components/rejected-product-alert'

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-secondary">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Navbar />
        <RejectedProductAlert />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  )
}
