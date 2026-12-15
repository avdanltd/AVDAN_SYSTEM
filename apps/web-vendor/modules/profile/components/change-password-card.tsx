'use client'

import { useMutation } from '@tanstack/react-query'
import { ChangePasswordForm, toast } from '@avdan/ui'

import { authService } from '@/modules/auth/services/auth.service'
import { Notice } from '@/components/ui-vendor'

export function ChangePasswordCard() {
  const { mutate, isPending, isError, error, reset: clear } = useMutation({
    mutationFn: authService.changePassword,
  })

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Choose a new password for signing in. Use at least 8 characters.</p>
      {isError && <Notice tone="red" urgent>Your password was not changed. {error.message}</Notice>}
      <ChangePasswordForm
        pending={isPending}
        onSubmit={(values, reset) => {
          clear()
          mutate(values, {
            onSuccess: () => {
              toast.success('Password changed.')
              reset()
            },
          })
        }}
      />
    </div>
  )
}
