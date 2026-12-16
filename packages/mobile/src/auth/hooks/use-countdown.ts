import { useEffect, useState } from 'react'

/** Seconds left before another code may be sent. Set it to restart the clock. */
export function useCountdown(initial: number) {
  const [seconds, setSeconds] = useState(initial)
  useEffect(() => {
    if (seconds <= 0) return
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [seconds])
  return [seconds, setSeconds] as const
}
