'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'

import {
  Button,
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  Input,
  Textarea,
  toast,
} from '@avdan/ui'
import { Notice, PasswordField } from '@/components/ui-vendor'
import { ROUTES } from '@/config/routes'
import { apiClient } from '@/lib/api-client'
import { AuthFrame } from './auth-frame'
import { OtpForm } from './otp-form'

const vendorRegisterSchema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(10, 'Enter a valid phone number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  business_name: z.string().min(2, 'Enter a business name'),
  business_type: z.string().min(2, 'Describe your business type'),
  description: z.string().min(10, 'Describe your store in at least 10 characters'),
})

type VendorRegisterInput = z.infer<typeof vendorRegisterSchema>

export function RegisterVendorForm() {
  const [step, setStep] = useState<'register' | 'otp'>('register')
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState<string>('')

  const form = useForm<VendorRegisterInput>({
    resolver: zodResolver(vendorRegisterSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      business_name: '',
      business_type: '',
      description: '',
    },
  })

  const registerMutation = useMutation({
    mutationFn: (data: VendorRegisterInput) =>
      apiClient.post<{ user_id: string; message: string }>('/auth/register/vendor', data),
    onSuccess: (data: { user_id: string; message: string }) => {
      setUserId(data.user_id)
      setEmail(form.getValues('email'))
      setStep('otp')
      toast.success('Check your email for the verification code')
    },
  })

  if (step === 'otp' && userId) {
    return <OtpForm userId={userId} email={email} onBack={() => setStep('register')} />
  }

  const text = (name: keyof VendorRegisterInput, label: string, props: React.ComponentProps<typeof Input>) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input className="h-11" {...props} {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

  return (
    <AuthFrame title="Create your account" subtitle="Tell us about yourself and your business." wide>
      {registerMutation.isError && (
        <Notice tone="red" urgent>
          {registerMutation.error.message}
        </Notice>
      )}
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit((data) => registerMutation.mutate(data))}
          className="grid grid-cols-1 gap-4 min-[761px]:grid-cols-2"
        >
          {text('name', 'Full name', { placeholder: 'Ada Obi', autoComplete: 'name' })}
          {text('email', 'Email address', { placeholder: 'you@example.com', type: 'email', autoComplete: 'email' })}
          {text('phone', 'Phone number', { placeholder: '+234 800 000 0000', type: 'tel', autoComplete: 'tel' })}
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordField placeholder="At least 8 characters" autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {text('business_name', 'Business name', { placeholder: 'Store name', autoComplete: 'organization' })}
          {text('business_type', 'Business type', { placeholder: 'e.g. Fashion' })}
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="min-[761px]:col-span-2">
                <FormLabel>Business description</FormLabel>
                <FormControl>
                  <Textarea placeholder="What does your store offer?" rows={3} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="space-y-3 min-[761px]:col-span-2">
            <Button type="submit" className="min-h-12 w-full text-base font-bold" disabled={registerMutation.isPending}>
              {registerMutation.isPending ? 'Creating account…' : 'Create account'}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link href={ROUTES.login} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </form>
      </Form>
    </AuthFrame>
  )
}
