import { EmptyBlock } from '@avdan/mobile'

import { useConnectivity } from '../use-connectivity'

/**
 * Retryable failure block for any screen that could not load: says "Connection needed" when the
 * device is actually offline, otherwise "Couldn't load <what>". Never claims a payment or a reset
 * email went through.
 *
 *   <LoadFailed what="your orders" onRetry={refetch} />
 */
export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  const { offline } = useConnectivity()
  return (
    <EmptyBlock
      icon={offline ? 'offline' : 'refresh'}
      tone={offline ? undefined : 'danger'}
      title={offline ? 'Connection needed' : `Couldn’t load ${what}`}
      text={offline ? `Reconnect to access ${what}.` : 'Please try again in a moment.'}
      action="Try again"
      onAction={onRetry}
    />
  )
}
