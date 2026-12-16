import type { Mutation } from '@tanstack/react-query'

import { ReadOnlyError, useGateStore } from '../store/gate.store'

/**
 * `MutationCache({ onMutate })` hook. Throwing here fails the mutation before its request is
 * made, and the calling hook's own `onError` shows the message. A mutation that must work for a
 * suspended store can opt out with `meta: { allowWhenSuspended: true }`.
 */
export function blockWritesWhenSuspended(_variables: unknown, mutation: Mutation<unknown, unknown, unknown, unknown>): void {
  if (!useGateStore.getState().readOnly) return
  if (mutation.meta?.allowWhenSuspended === true) return
  throw new ReadOnlyError()
}
