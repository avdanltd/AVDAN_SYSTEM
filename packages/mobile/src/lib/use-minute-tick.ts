import { useEffect, useState } from 'react'

/**
 * Re-renders the caller once a minute so relative times ("just now", "12m ago") keep moving.
 * Without it a row whose props never change shows the age it had when it first rendered.
 */
export function useMinuteTick(): number {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000)
    return () => clearInterval(id)
  }, [])
  return tick
}
