import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiClientError, toast } from '@avdan/mobile'

import { riderService } from '../services/rider.service'

/** The rider's own record — the source of truth for online/offline across app restarts. */
export function useRiderProfile() {
  return useQuery({
    queryKey: ['rider-profile'],
    queryFn: () => riderService.getProfile(),
    staleTime: 30_000,
  })
}

/** The switch shows only what the server has confirmed: nothing is flipped ahead of the answer. */
export function useAvailability() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (online: boolean) => riderService.setAvailability(online),
    // Fail at once without a connection instead of queueing a change to apply later.
    networkMode: 'always',
    onMutate: () => queryClient.cancelQueries({ queryKey: ['rider-profile'] }),
    onSuccess: (data) => {
      queryClient.setQueryData(['rider-profile'], data)
      toast.success(
        data.online ? 'You are now online' : 'You are now offline',
        data.online ? 'Dispatch can assign you deliveries.' : 'You will not receive new assignments.',
      )
    },
    onError: (error: Error, online) => {
      toast.error(
        online ? 'Could not go online' : 'Could not go offline',
        error instanceof ApiClientError
          ? error.message
          : `Check your internet connection. You are still ${online ? 'offline' : 'online'}.`,
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['rider-profile'] })
    },
  })
}
