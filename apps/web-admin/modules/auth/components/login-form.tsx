'use client'

import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Lock, Mail, Shield } from 'lucide-react'

import {
  Button, CodeSignIn, Form, FormField, FormItem, FormLabel, FormControl, FormMessage, Input, Notice, PasswordField,
} from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { loginSchema, type LoginInput } from '../schemas/auth.schemas'
import { authService } from '../services/auth.service'
import { useCodeLogin, useLogin } from '../hooks/use-login'
import { AuthFrame } from './auth-frame'

/** Why the visitor was sent here, from `?error=`. */
function ArrivalNotice() {
  const reason = useSearchParams().get('error')
  if (reason === 'unauthorized') {
    return (
      <Notice tone="red" urgent icon={<Shield className="h-4 w-4" />}>
        <strong>Staff access only.</strong> That account cannot open the admin workspace. Sign in with an invited staff account.
      </Notice>
    )
  }
  if (reason === 'expired') {
    return (
      <Notice tone="gold" urgent icon={<Lock className="h-4 w-4" />}>
        <strong>Your session expired.</strong> Sign in again to continue.
      </Notice>
    )
  }
  return null
}

function SignIn() {
  const { mutate: login, isPending, error, reset } = useLogin()
  const { mutateAsync: verifyLoginCode } = useCodeLogin()
  const [withCode, setWithCode] = useState(false)
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  return (
    <AuthFrame
      title={withCode ? 'Sign in with a code' : 'Sign in to AVDAN'}
      subtitle={withCode ? undefined : 'Use your staff email and password to access the admin workspace.'}
    >
      <ArrivalNotice />
      {withCode ? (
        <CodeSignIn
          requestCode={async (email) => {
            await authService.requestCode(email, 'login')
          }}
          verifyCode={async (email, code) => {
            await verifyLoginCode({ email, code })
          }}
          onUsePassword={() => setWithCode(false)}
        />
      ) : (
        <>
          {error && (
            <Notice tone="red" urgent>
              {error.message}
            </Notice>
          )}
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit((data) => login(data))}
              onChange={() => error && reset()}
              className="space-y-4"
              noValidate
            >
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Staff email</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="email" placeholder="name@avdanstore.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordField autoComplete="current-password" placeholder="Enter password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="text-right">
                <Link href={ROUTES.forgotPassword} className="inline-flex min-h-11 items-center text-sm font-bold text-info hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </Form>
          <Button type="button" variant="outline" className="min-h-12 w-full gap-2 font-bold" onClick={() => setWithCode(true)}>
            <Mail aria-hidden />
            Sign in with email code
          </Button>
        </>
      )}
      <p className="text-xs text-muted-foreground">Authorised AVDAN staff only. Contact your administrator for an invitation.</p>
    </AuthFrame>
  )
}

export function LoginForm() {
  // Reading the query string needs a Suspense boundary.
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  )
}
