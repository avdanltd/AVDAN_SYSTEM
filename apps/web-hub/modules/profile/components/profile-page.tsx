'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import {
  Button,
  ContactSupport,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  PageBody,
  PageHeader,
  Panel,
  RecordStatusPill,
  Skeleton,
  useOnline,
} from '@avdan/ui'
import { CONTACT_EMAILS } from '@avdan/types'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useUpdateProfile } from '../hooks/use-update-profile'
import { ChangePasswordCard } from './change-password-card'
import { HubDetailsCard } from './hub-details-card'

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter 2 to 80 characters').max(80, 'Enter 2 to 80 characters'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Enter a valid phone number')
    .or(z.literal('')),
})

type ProfileFormValues = z.infer<typeof profileSchema>

function PersonalDetails() {
  const { user } = useSession()
  const { mutate: updateProfile, isPending } = useUpdateProfile()
  const online = useOnline()
  const form = useForm<ProfileFormValues>({ resolver: zodResolver(profileSchema), defaultValues: { name: '', phone: '' } })

  useEffect(() => {
    if (user) form.reset({ name: user.name ?? '', phone: user.phone ?? '' })
  }, [user, form])

  if (!user) return <Skeleton className="h-96 w-full rounded-2xl" />

  const onSubmit = (values: ProfileFormValues) => {
    // The API cannot remove a saved number, so say so instead of quietly keeping it.
    if (!values.phone && user.phone) {
      form.setError('phone', { message: 'A saved number can’t be removed here. Enter a number.' })
      return
    }
    updateProfile({ name: values.name, phone: values.phone || undefined })
  }

  return (
    <Panel>
      <h2 className="text-lg font-bold">Personal information</h2>
      <div className="my-4 flex items-center gap-3">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-info-muted text-lg font-bold text-info">
          {(user.name ?? 'H').split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-bold">{user.name ?? '—'}</p>
          <p className="mb-1 text-sm text-muted-foreground">Hub agent</p>
          <RecordStatusPill status={user.status} />
        </div>
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full name</FormLabel>
                <FormControl>
                  <Input className="h-11" autoComplete="name" maxLength={80} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone number</FormLabel>
                <FormControl>
                  <Input className="h-11" type="tel" autoComplete="tel" placeholder="+234 800 000 0000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="space-y-2">
            <label htmlFor="profile-email" className="text-sm font-medium">
              Email address
            </label>
            <Input id="profile-email" className="h-11 bg-secondary text-muted-foreground" readOnly value={user.email ?? '—'} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-11 font-bold" disabled={isPending || !online}>
              {isPending ? 'Saving…' : 'Save profile'}
            </Button>
            <Button type="button" variant="outline" className="min-h-11 font-bold" disabled={isPending || !form.formState.isDirty} onClick={() => form.reset()}>
              Cancel
            </Button>
          </div>
        </form>
      </Form>
    </Panel>
  )
}

export function ProfilePage() {
  return (
    <PageBody>
      <PageHeader title="Profile" description="Manage your account and your hub’s details." />
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="min-w-0 space-y-4">
          <PersonalDetails />
          <ChangePasswordCard />
        </div>
        <div className="min-w-0 space-y-4">
          <HubDetailsCard />
          <div className="[&_a]:inline-block [&_a]:py-3">
            <ContactSupport email={CONTACT_EMAILS.business} audience="Hub agents" chatHref="/support" />
          </div>
        </div>
      </div>
    </PageBody>
  )
}
