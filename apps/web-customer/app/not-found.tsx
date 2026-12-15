import { SearchX } from 'lucide-react'
import { AppShell } from '@/components/layout/app-shell'
import { SystemState } from '@/components/common/system-state'
import { ROUTES } from '@/config/routes'

export const metadata = { title: 'Page not found — AVDAN' }

export default function NotFound() {
  return (
    <AppShell>
      <SystemState
        icon={<SearchX className="h-9 w-9" aria-hidden />}
        title="Page not found"
        message="The page you are looking for may have moved or no longer exists."
        primary={{ label: 'Go to the home page', href: ROUTES.home }}
        secondary={{ label: 'Browse products', href: ROUTES.products }}
      />
    </AppShell>
  )
}
