'use client'

import { ROLE_LABELS } from '@avdan/types'
import { useMutation, useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { SetPasswordCard, buttonVariants } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { authService } from '../services/auth.service'
import { AuthFrame } from './auth-frame'

export function SetPasswordPage() {
  const token = useSearchParams().get('token') ?? ''

  const invite = useQuery({
    queryKey: ['invite', token],
    queryFn: () => authService.getInvite(token),
    enabled: Boolean(token),
    retry: false,
  })
  const save = useMutation({
    mutationFn: (password: string) => authService.setPassword({ token, password }),
  })

  const linkError = !token
    ? 'This link is incomplete. Open the link from your invitation email.'
    : invite.isError
      ? invite.error.message
      : null

  return (
    <SetPasswordCard
      frame={({ title, subtitle, children }) => (
        <AuthFrame title={title} subtitle={subtitle}>
          {invite.data && (
            <dl className="divide-y divide-border rounded-xl border border-border px-4 text-sm">
              {[
                ['Name', invite.data.name ?? '—'],
                ['Email', invite.data.email ?? '—'],
                ['Role', ROLE_LABELS[invite.data.role] ?? invite.data.role],
              ].map(([term, value]) => (
                <div key={term} className="flex justify-between gap-3 py-2.5">
                  <dt className="text-muted-foreground">{term}</dt>
                  <dd className="min-w-0 break-words text-right font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
          {linkError && (
            <Link href={ROUTES.login} className={buttonVariants({ variant: 'outline', className: 'min-h-12 w-full font-bold' })}>
              Back to sign in
            </Link>
          )}
        </AuthFrame>
      )}
      invitee={invite.data ?? null}
      loading={Boolean(token) && invite.isPending}
      linkError={linkError}
      submitting={save.isPending}
      submitError={save.isError ? save.error.message : null}
      done={save.isSuccess}
      onSubmit={(password) => save.mutate(password)}
      signInSlot={
        <div className="space-y-3">
          <Link href={ROUTES.login} className={buttonVariants({ className: 'w-full' })}>
            Go to sign in
          </Link>
        </div>
      }
    />
  )
}
