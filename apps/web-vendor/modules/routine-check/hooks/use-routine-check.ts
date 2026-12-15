import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@avdan/ui'

import { routineCheckService, type RoutineCheck } from '../services/routine-check.service'

const KEY = ['routine-check']

/** Re-asked every few minutes, so a "remind me later" comes back on its own. */
export function useRoutineCheck() {
  return useQuery({
    queryKey: KEY,
    queryFn: routineCheckService.get,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  })
}

function useCheckMutation<V>(mutationFn: (v: V) => Promise<RoutineCheck>, failure: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
    onError: (error: Error) => toast.error(error.message || failure),
  })
}

export const useConfirmRoutineCheck = () =>
  useCheckMutation((items: string[]) => routineCheckService.confirm(items), 'Could not save your check')

export const useSnoozeRoutineCheck = () =>
  useCheckMutation(() => routineCheckService.snooze(), 'Could not set the reminder')
