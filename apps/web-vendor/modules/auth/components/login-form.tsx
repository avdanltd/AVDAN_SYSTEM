'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { Mail } from 'lucide-react'

import {
  Button,
  CodeSignIn,
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  Input,
} from '@avdan/ui'
import { Notice, PasswordField } from '@/components/ui-vendor'
import { authService } from '../services/auth.service'
import { ROUTES } from '@/config/routes'
import { AuthFrame } from './auth-frame'
import { describeLoginError } from '../lib/login-errors'

import { loginSchema, type LoginInput } from '../schemas/auth.schemas'
import { useCodeLogin, useLogin } from '../hooks/use-login'

export function LoginForm() {
  const { mutate: login, isPending, error, reset } = useLogin()
  const { mutateAsync: verifyLoginCode } = useCodeLogin()
  const [withCode, setWithCode] = useState(false)

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const failure = error ? describeLoginError(error.message) : null

  return (
    <AuthFrame
      title={withCode ? 'Sign in by email' : 'Welcome back'}
      subtitle={withCode ? 'We will send a six-digit code to your account email.' : 'Sign in to manage your store.'}
    >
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
          {failure && (
            <Notice tone="red" urgent>
              {failure.text}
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
                    <FormLabel>Email address</FormLabel>
                    <FormControl>
                      <Input className="h-11" placeholder="you@example.com" type="email" autoComplete="email" {...field} />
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
                      <PasswordField placeholder="Enter password" autoComplete="current-password" {...field} />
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
              <Button type="submit" className="min-h-12 w-full text-base font-bold" disabled={isPending}>
                {isPending ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </Form>
          <Button type="button" variant="outline" className="min-h-12 w-full gap-2 text-base font-bold" onClick={() => setWithCode(true)}>
            <Mail className="h-4 w-4" aria-hidden />
            Sign in with an email code
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            New to AVDAN?{' '}
            <Link href={ROUTES.register} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
              Create an account
            </Link>
          </p>
        </>
      )}
    </AuthFrame>
  )
}
