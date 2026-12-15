import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'

import { useSession } from '@/modules/auth/hooks/use-session'
import { branchesService, type JoinRequestPayload } from '../services/branches.service'

export function useMyBusiness() {
  const { user } = useSession()
  return useQuery({ queryKey: ['my-business', user?.id ?? 'anon'], queryFn: branchesService.get, refetchInterval: 60_000 })
}

/** A value that follows `value` after it has stopped changing for `ms`, so typing does not fire a lookup per key. */
export function useDebounced<T>(value: T, ms = 250): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return settled
}

export function useBusinessSuggestions(q: string) {
  const term = q.trim()
  return useQuery({
    queryKey: ['business-suggest', term],
    queryFn: () => branchesService.suggest(term),
    enabled: term.length >= 2,
    staleTime: 30_000,
  })
}

export function useBranchActions() {
  const qc = useQueryClient()
  const done = () => void qc.invalidateQueries({ queryKey: ['my-business'] })
  return {
    request: useMutation({
      mutationFn: (p: JoinRequestPayload) => branchesService.request(p),
      onSuccess: () => toast.success('Sent to AVDAN. We will check it and let you know.'),
      onSettled: done,
    }),
    cancel: useMutation({
      mutationFn: branchesService.cancel,
      onSuccess: () => toast.success('Request cancelled.'),
      onSettled: done,
    }),
    leave: useMutation({
      mutationFn: branchesService.leave,
      onSuccess: () => toast.success('Your store now shows on its own.'),
      onSettled: done,
    }),
  }
}
