import { useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useSession } from '@/modules/auth/hooks/use-session'
import { messagesService, type VendorMessage } from '../services/messages.service'

export const MESSAGE_POLL_MS = 10_000

/**
 * The conversation with AVDAN, re-checked every 10 seconds. Reading it is what marks AVDAN's
 * messages read on the server, so whenever the list changes (and on the first load) the attention
 * counters and the notification bell are refreshed to match.
 */
export function useMessages() {
  const qc = useQueryClient()
  const { user } = useSession()
  const seen = useRef<number | null>(null)
  return useQuery({
    queryKey: ['vendor-messages', user?.id ?? 'anon'],
    queryFn: async () => {
      const rows = await messagesService.list()
      if (seen.current !== rows.length) {
        seen.current = rows.length
        void qc.invalidateQueries({ queryKey: ['attention'] })
        void qc.invalidateQueries({ queryKey: ['notifications'] })
      }
      return rows
    },
    refetchInterval: MESSAGE_POLL_MS,
  })
}

export function useSendMessage() {
  const qc = useQueryClient()
  const { user } = useSession()
  return useMutation({
    mutationFn: (body: string) => messagesService.send(body),
    onSuccess: (sent) => {
      // Show the saved message immediately; the next poll reconciles with the server.
      qc.setQueryData<VendorMessage[]>(['vendor-messages', user?.id ?? 'anon'], (old) =>
        old && !old.some((m) => m.id === sent.id) ? [...old, sent] : old,
      )
    },
  })
}
