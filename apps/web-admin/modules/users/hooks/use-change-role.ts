import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from '@avdan/ui'
import { usersService } from '../services/users.service'

export function useChangeRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => usersService.changeRole(id, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('Role changed. They will be asked to sign in again.')
    },
  })
}
