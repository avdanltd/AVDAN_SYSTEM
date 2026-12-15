'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  CodeSignIn,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  PasswordInput,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@avdan/ui'

import { authService } from '../services/auth.service'
import { useCodeLogin, useLogin } from '../hooks/use-login'
import { loginSchema, type LoginFormValues } from '../schemas/auth.schemas'

export function LoginForm() {
  const { mutate: login, isPending } = useLogin()
  const { mutateAsync: verifyLoginCode } = useCodeLogin()
  const [withCode, setWithCode] = useState(false)

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">AVDAN Rider</CardTitle>
        <CardDescription>Sign in to your rider account</CardDescription>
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
          <form onSubmit={form.handleSubmit((v) => login(v))} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="you@example.com" autoComplete="email" {...field} />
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
                    <PasswordInput placeholder="••••••••" autoComplete="current-password" {...field} />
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
              {isPending ? 'Signing in…' : 'Sign in'}
            </Button>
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
  )
}
