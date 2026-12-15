'use client'

import Link from 'next/link'
import { Heart, Lock, Store } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { useSignInPrompt, type PromptKind } from '@/modules/auth/store/sign-in-prompt.store'

const COPY: Record<PromptKind, { title: string; text: string; Icon: typeof Heart }> = {
  save: {
    title: 'Sign in to save this',
    text: 'Keep your wishlist and followed stores together on your AVDAN account.',
    Icon: Heart,
  },
  follow: {
    title: 'Sign in to follow this store',
    text: 'Keep your wishlist and followed stores together on your AVDAN account.',
    Icon: Store,
  },
  cart: {
    title: 'Sign in to continue',
    text: 'Your cart will be here when you sign in.',
    Icon: Lock,
  },
  continue: {
    title: 'Sign in to continue',
    text: 'Manage your orders and account details after signing in.',
    Icon: Lock,
  },
}

/**
 * Guest prompt: a sheet rising from the bottom on phones, a centred dialog on larger screens.
 * Mounted once in the app shell; opened through useSignInPrompt.
 */
export function SignInPrompt() {
  const { kind, close } = useSignInPrompt()
  const copy = COPY[kind ?? 'save']
  const { Icon } = copy

  return (
    <Dialog open={kind !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent
        className={[
          'max-w-[26rem] gap-0 rounded-3xl p-7 text-center',
          // Phone: bottom sheet.
          'max-md:bottom-0 max-md:left-0 max-md:top-auto max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0',
          'max-md:rounded-b-none max-md:px-6 max-md:pb-[calc(1.5rem+env(safe-area-inset-bottom))]',
          'max-md:data-[state=closed]:slide-out-to-bottom max-md:data-[state=open]:slide-in-from-bottom',
          'max-md:data-[state=closed]:zoom-out-100 max-md:data-[state=open]:zoom-in-100',
        ].join(' ')}
      >
        <span className="mx-auto mb-4 hidden h-1.5 w-10 rounded-full bg-border max-md:block" aria-hidden />
        <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-accent text-info">
          <Icon className="h-7 w-7" />
        </span>
        <DialogTitle className="text-xl leading-tight">{copy.title}</DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.text}</DialogDescription>
        <div className="mt-6 flex flex-col gap-3">
          <Button asChild size="lg" className="w-full">
            <Link href={ROUTES.login} onClick={close}>
              Sign in
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link href={ROUTES.register} onClick={close}>
              Create account
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
