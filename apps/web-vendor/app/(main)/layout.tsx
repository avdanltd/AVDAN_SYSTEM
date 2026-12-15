import { AppShell } from '@/components/layout/app-shell'
import { SessionProvider } from '@/components/common/session-provider'
import { StoreGate } from '@/modules/account/components/store-gate'
import { DailyCheck } from '@/modules/routine-check/components/daily-check'

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <SessionProvider>
        <StoreGate activeOnly={<DailyCheck />}>{children}</StoreGate>
      </SessionProvider>
    </AppShell>
  )
}
