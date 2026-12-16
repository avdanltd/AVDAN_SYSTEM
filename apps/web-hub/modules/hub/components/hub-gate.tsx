'use client'

import { StateView } from '@avdan/ui'
import { CONTACT_EMAILS } from '@avdan/types'
import { useMyHub } from '@/modules/profile/hooks/use-my-hub'
import { hubGate, type HubGateKind } from '../lib/hub-errors'

export function HubGateView({ kind }: { kind: HubGateKind }) {
  return (
    <StateView
      art="lock"
      title={kind === 'inactive' ? 'Your hub is inactive' : 'No hub assigned'}
      message={
        kind === 'inactive'
          ? 'This hub cannot accept operational updates. Contact your administrator.'
          : 'An active hub assignment is required to receive and inspect parcels. Ask your AVDAN administrator to assign you to one.'
      }
      action={{ label: 'Contact support', href: `mailto:${CONTACT_EMAILS.business}` }}
    />
  )
}

/** Every hub page needs an active hub; without one it shows why instead of failed requests. */
export function HubGate({ children }: { children: React.ReactNode }) {
  const { error } = useMyHub()
  const kind = hubGate(error)
  return kind ? <HubGateView kind={kind} /> : <>{children}</>
}
