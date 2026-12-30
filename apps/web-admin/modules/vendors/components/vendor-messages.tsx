'use client'

import { useQuery } from '@tanstack/react-query'
import { InlineError, Panel, Skeleton, SupportThread } from '@avdan/ui'

import { apiClient } from '@/lib/api-client'

const WS_URL = `${process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:8000/ws'}/chat`

// One-tap starting points for the things admins most often have to chase.
const QUICK_REPLIES = [
  {
    label: 'Ask for pickup pin',
    text: 'Please set your pickup location on the map: stand at the exact place riders will collect goods from and tap "Use my current location". It decides the delivery fee customers pay.',
  },
  { label: 'Ask for address', text: 'Please add your full business address (state, LGA, city and street) in your store profile.' },
  { label: 'Ask for description', text: 'Please add a short description of your business so customers know what you sell.' },
]

/** The vendor's support thread, live. The same conversation appears in the Support inbox and in
 *  the vendor's own app and portal. */
export function VendorMessages({ vendorId, vendorName }: { vendorId: string; vendorName: string }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['vendor-support-thread', vendorId],
    queryFn: () => apiClient.get<{ id: string }>(`/admin/support/by-vendor/${vendorId}`),
  })

  return (
    <Panel className="space-y-3">
      <div>
        <h2 className="text-base font-bold">Message {vendorName}</h2>
        <p className="text-xs text-muted-foreground">
          They get it in their app and portal, by push and by email, and can reply here. It is the same chat as in the Support inbox.
        </p>
      </div>
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError || !data ? (
        <InlineError message="Couldn't load the messages." onRetry={() => void refetch()} />
      ) : (
        <SupportThread
          api={apiClient}
          wsUrl={WS_URL}
          as="staff"
          conversationId={data.id}
          allowNotes
          quickReplies={QUICK_REPLIES}
          className="h-[28rem]"
        />
      )}
    </Panel>
  )
}
