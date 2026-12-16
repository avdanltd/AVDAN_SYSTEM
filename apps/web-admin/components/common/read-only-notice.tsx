'use client'

import { Shield } from 'lucide-react'

import { Notice } from '@avdan/ui'
import { useSession } from '@/modules/auth/hooks/use-session'

/** Tells Support why the controls are missing. Renders nothing for administrators. */
export function ReadOnlyNotice({ children }: { children?: React.ReactNode }) {
  const { role } = useSession()
  if (role !== 'support') return null
  return (
    <Notice tone="blue" icon={<Shield className="h-4 w-4" />}>
      <strong>Support access.</strong>{' '}
      {children ?? 'You can view these records and assist users. Approvals and money changes need an administrator.'}
    </Notice>
  )
}
