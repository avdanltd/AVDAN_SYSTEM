'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  toast,
} from '@avdan/ui'
import { authService } from '@/modules/auth/services/auth.service'
import { useAuthStore } from '@/modules/auth/store/auth.store'

/** Delete (anonymise) the signed-in customer's account. Refused by the server while an order is in progress. */
export function DeleteAccountCard() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const clearUser = useAuthStore((s) => s.clearUser)
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  // People who sign in with an emailed code may never have set a password, so a code is offered too.
  const [useCode, setUseCode] = useState(false)
  const sendCode = useMutation({ mutationFn: () => authService.requestDeleteCode() })
  const proof = useCode ? (/^\d{6}$/.test(code) ? { code } : null) : password ? { password } : null

  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: (p: { password: string } | { code: string }) => authService.deleteAccount(p),
    onSuccess: () => {
      toast.success('Your account has been deleted.')
      clearUser()
      queryClient.clear()
      router.push('/')
    },
  })

  function close() {
    setOpen(false)
    setPassword('')
    setCode('')
    setUseCode(false)
    sendCode.reset()
    reset()
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-base text-destructive">Delete account</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          This removes your name, email and phone number and signs you out for good. It can&apos;t be undone. Order and payment records are kept as
          the law requires, without your personal details.{' '}
          <Link href="/delete-account" className="text-primary underline">
            Read what is removed and kept
          </Link>
          .
        </p>
        <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
          Delete my account
        </Button>
      </CardContent>

      {open && (
        <Dialog open onOpenChange={(o) => !o && close()}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Delete your account?</DialogTitle>
              <DialogDescription>Enter your password, or ask for a code by email, to confirm. This can&apos;t be undone.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              {useCode ? (
                <>
                  <Label htmlFor="del-code">6-digit code</Label>
                  <Input
                    id="del-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  />
                  <p className="text-xs text-muted-foreground">
                    {sendCode.isPending ? 'Sending a code to your email…' : sendCode.isSuccess ? 'We emailed a code to your account email.' : null}
                    {sendCode.isError ? sendCode.error.message : null}
                  </p>
                  <div className="flex gap-4 text-sm">
                    <button type="button" className="text-primary underline" onClick={() => sendCode.mutate()}>
                      Send a new code
                    </button>
                    <button type="button" className="text-primary underline" onClick={() => setUseCode(false)}>
                      Use my password
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Label htmlFor="del-pw">Password</Label>
                  <Input id="del-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button
                    type="button"
                    className="text-sm text-primary underline"
                    onClick={() => {
                      setUseCode(true)
                      if (!sendCode.isSuccess) sendCode.mutate()
                    }}
                  >
                    No password? Email me a code instead
                  </button>
                </>
              )}
              {error && <p className="text-sm text-destructive">{error.message}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={isPending}>
                Keep my account
              </Button>
              <Button variant="destructive" disabled={!proof || isPending} onClick={() => proof && mutate(proof)}>
                {isPending ? 'Deleting…' : 'Delete permanently'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  )
}
