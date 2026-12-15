'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'

import {
  AuthSplitShell,
  Button,
  CodeSignIn,
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  Input,
  PasswordInput,
  Logo,
} from '@avdan/ui'
import { authService } from '../services/auth.service'
import { ROUTES } from '@/config/routes'

import { loginSchema, type LoginInput } from '../schemas/auth.schemas'
import { useCodeLogin, useLogin } from '../hooks/use-login'

export function LoginForm() {
  const { mutate: login, isPending } = useLogin()
  const { mutateAsync: verifyLoginCode } = useCodeLogin()
  const [withCode, setWithCode] = useState(false)

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  return (
    <AuthSplitShell
      imageSrc="/brand/auth-hero.jpg"
      imageAlt="AVDAN delivery rider en route at night"
      badgeSrc="/brand/logo-badge.png"
      tagline="Everything you need, delivered — from trusted local vendors to your door."
      badges={[
        { value: '500+', label: 'Vendors' },
        { value: '10k+', label: 'Orders delivered' },
      ]}
    >
      <Logo href="/" size="md" className="mb-8" />
      <h1 className="font-display text-2xl font-bold text-foreground">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to continue to your account</p>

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
          <Form {...form}>
        <form onSubmit={form.handleSubmit((data) => login(data))} className="mt-6 space-y-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email address</FormLabel>
                <FormControl>
                  <Input placeholder="you@example.com" type="email" {...field} />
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
                  <PasswordInput placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="text-right">
            <Link href="/forgot-password" className="text-sm text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={isPending}>
            {isPending ? 'Signing in...' : 'Sign in'}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link href={ROUTES.register} className="font-medium text-primary hover:underline">
              Create one
            </Link>
          </p>
        </form>
      </Form>
          <button
            type="button"
            onClick={() => setWithCode(true)}
            className="mt-4 block w-full text-center text-sm font-medium text-primary hover:underline"
          >
            Sign in with an email code instead
          </button>
        </>
      )}
    </AuthSplitShell>
  )
}
