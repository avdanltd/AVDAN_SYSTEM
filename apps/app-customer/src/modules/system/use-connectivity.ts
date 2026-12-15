import { useEffect, useState } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import { useNetInfo } from '@react-native-community/netinfo'

const SLOW_AFTER_MS = 8000

/** Real signals only: the OS reachability state, and "a request has been in flight for 8s". */
export function useConnectivity(): { offline: boolean; slow: boolean } {
  const net = useNetInfo()
  const offline = net.isConnected === false || net.isInternetReachable === false
  const fetching = useIsFetching() > 0
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    if (!fetching || offline) return
    const id = setTimeout(() => setWaited(true), SLOW_AFTER_MS)
    return () => {
      clearTimeout(id)
      setWaited(false)
    }
  }, [fetching, offline])
  return { offline, slow: waited && fetching && !offline }
}
