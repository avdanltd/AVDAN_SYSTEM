'use client'

import { useMutation } from '@tanstack/react-query'

import { ChangePasswordForm, Panel, toast } from '@avdan/ui'

import { authService } from '@/modules/auth/services/auth.service'

export function ChangePasswordCard() {
  const { mutate, isPending } = useMutation({
    mutationFn: authService.changePassword,
    gcTime: 0, // passwords: do not keep them in the mutation cache
    onError: (err: Error) => toast.error(err.message ?? 'Could not change your password.'),
  })

  return (
    <Panel>
      <h2 className="text-lg font-bold">Change password</h2>
      <p className="mb-4 text-[13px] text-muted-foreground">Choose a strong password with at least 8 characters.</p>
      <div className="[&_button[type=submit]]:min-h-11 [&_button[type=submit]]:font-bold [&_form]:max-w-none [&_input]:h-11">
        <ChangePasswordForm
          pending={isPending}
          onSubmit={(values, reset) => {
            if (isPending) return
            mutate(values, {
              onSuccess: () => {
                toast.success('Password changed.')
                reset()
              },
            })
          }}
        />
      </div>
    </Panel>
  )
}
