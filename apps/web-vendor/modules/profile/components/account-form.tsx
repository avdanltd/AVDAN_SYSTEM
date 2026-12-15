'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button, Input, Skeleton } from '@avdan/ui'

import { useAccount, useUpdateAccount } from '../hooks/use-profile'
import { Field, describedBy } from './field'
import { Notice } from '@/components/ui-vendor'

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  email: z.string().trim().email('Check your email.').or(z.literal('')),
  phone: z.string().trim().min(7, 'Enter a valid phone number.').or(z.literal('')),
})
type Values = z.infer<typeof schema>

export function AccountForm() {
  const { data: user, isLoading, isError, refetch } = useAccount()
  const update = useUpdateAccount()
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', phone: '' } })
  const { errors } = form.formState

  useEffect(() => {
    if (user) form.reset({ name: user.name ?? '', email: user.email ?? '', phone: user.phone ?? '' })
  }, [user, form])

  if (isLoading) return <FormSkeleton rows={3} />
  if (isError && !user) {
    return (
      <Notice tone="red" urgent action={<Button variant="outline" className="min-h-11" onClick={() => void refetch()}>Retry</Button>}>
        We could not load your account.
      </Notice>
    )
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((v) =>
        update.mutate({ name: v.name, email: v.email || undefined, phone: v.phone || undefined }),
      )}
    >
      {update.isError && <Notice tone="red" urgent>Changes couldn&apos;t be saved. {update.error.message}</Notice>}
      <Field id="acc-name" label="Full name" error={errors.name?.message}>
        <Input id="acc-name" className="min-h-11" autoComplete="name" aria-invalid={!!errors.name} aria-describedby={describedBy('acc-name', undefined, errors.name?.message)} {...form.register('name')} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="acc-email" label="Email address" error={errors.email?.message}>
          <Input id="acc-email" type="email" className="min-h-11" autoComplete="email" aria-invalid={!!errors.email} aria-describedby={describedBy('acc-email', undefined, errors.email?.message)} {...form.register('email')} />
        </Field>
        <Field id="acc-phone" label="Phone number" hint="Riders and AVDAN use this to reach you about orders." error={errors.phone?.message}>
          <Input id="acc-phone" type="tel" className="min-h-11" autoComplete="tel" placeholder="+234 800 000 0000" aria-invalid={!!errors.phone} aria-describedby={describedBy('acc-phone', 'h', errors.phone?.message)} {...form.register('phone')} />
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" className="min-h-11" disabled={update.isPending}>
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}

export function FormSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
    </div>
  )
}
