'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'

/** Light/dark switch. `dark` stays false until mounted so server and client markup agree. */
export function useThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === 'dark'
  return { dark, toggle: () => setTheme(dark ? 'light' : 'dark') }
}

/** Flashes the tab title ("(3) NEW ORDER!") while something waits, for background tabs. */
export function useTitleFlash(count: number, label: string) {
  useEffect(() => {
    if (count <= 0) return
    const original = document.title
    let on = false
    const id = window.setInterval(() => {
      on = !on
      document.title = on ? `(${count}) ${label}!` : original
    }, 1_000)
    return () => {
      window.clearInterval(id)
      document.title = original
    }
  }, [count, label])
}

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
}
