import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 1024px)'

/** True at the desktop breakpoint (lg, 1024px). Bulk editing is desktop only; the server render assumes narrow. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(QUERY)
      mq.addEventListener('change', notify)
      return () => mq.removeEventListener('change', notify)
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}
