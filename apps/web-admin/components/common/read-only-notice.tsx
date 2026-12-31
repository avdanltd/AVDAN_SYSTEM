'use client'

import { Shield } from 'lucide-react'

import { Notice } from '@avdan/ui'
import { useCan, useSession } from '@/modules/auth/hooks/use-session'

/** Tells a role why a page's controls are missing. Pass the permission that unlocks them: the
 *  notice shows only to people who do not hold it. */
export function ReadOnlyNotice({ permission, children }: { permission: string; children?: React.ReactNode }) {
  const { user } = useSession()
  const allowed = useCan(permission)
  if (!user || allowed) return null
  return (
    <Notice tone="blue" icon={<Shield className="h-4 w-4" />}>
      <strong>{user.role_label ?? 'Your role'} access.</strong>{' '}
      {children ?? 'You can view these records. Changing them needs a role with edit access.'}
    </Notice>
  )
}
