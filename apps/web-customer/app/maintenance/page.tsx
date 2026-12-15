import { Wrench } from 'lucide-react'
import { SystemState } from '@/components/common/system-state'

export const metadata = { title: 'Back soon — AVDAN' }

export default function Page() {
  return (
    <SystemState
      tone="warning"
      icon={<Wrench className="h-9 w-9" aria-hidden />}
      title="We will be back soon"
      message="AVDAN is being updated. Your cart and orders are safe. Please check again in a few minutes."
      primary={{ label: 'Try again', href: '/' }}
    />
  )
}
