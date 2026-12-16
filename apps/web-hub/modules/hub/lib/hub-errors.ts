import { ApiClientError } from '@/lib/api-client'

export type HubGateKind = 'unassigned' | 'inactive'

/** Reads the answer of GET /hub/me: is this agent allowed to work at a hub at all? The API says
 *  422 HUB_NOT_ASSIGNED without a hub and 404 when the assigned hub has been switched off. */
export function hubGate(err: unknown): HubGateKind | null {
  if (!(err instanceof ApiClientError)) return null
  if (err.code === 'HUB_NOT_ASSIGNED') return 'unassigned'
  return err.status === 404 ? 'inactive' : null
}

/** A sentence a person can act on, for a failed receive or decision. */
export function actionErrorMessage(err: unknown): string {
  if (!(err instanceof ApiClientError)) return 'No connection. Check your network and try again.'
  if (err.status === 409 || err.code === 'INVALID_TRANSITION') return 'This order has moved on. Refresh and check its status.'
  if (err.status >= 500) return 'The server could not do that. Try again shortly.'
  return err.message
}
