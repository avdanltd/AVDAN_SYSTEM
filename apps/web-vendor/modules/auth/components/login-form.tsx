'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'

import {
  Button,
  CodeSignIn,
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription,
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
    <div className="flex min-h-screen items-center justify-center bg-secondary p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Logo href="/" size="lg" className="mb-2" />
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Welcome back — enter your credentials to continue</CardDescription>
        </CardHeader>
        <CardContent>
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
            <form onSubmit={form.handleSubmit((data) => login(data))} className="space-y-4">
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
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? 'Signing in...' : 'Sign in'}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                Don&apos;t have an account?{' '}
                <Link href={ROUTES.register} className="text-primary hover:underline">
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
        </CardContent>
      </Card>
    </div>
  )
}
