'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import {
  Avatar,
  AvatarFallback,
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  PageHeader,
  Panel,
  RecordStatusPill,
  Skeleton,
  StateView,
} from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { useProfile, useUpdateProfile } from '../hooks/use-profile'
import { ChangePasswordCard } from './change-password-card'

const ROLE_LABEL: Record<string, string> = { admin: 'Administrator', support: 'Support' }

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
})

type ProfileFormValues = z.infer<typeof profileSchema>

function getInitials(name: string | null | undefined): string {
  if (!name) return 'A'
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function ProfilePage() {
  const { data: profile, isLoading, refetch } = useProfile()
  const { mutate: updateProfile, isPending: saving } = useUpdateProfile()

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', phone: '' },
  })

  useEffect(() => {
    if (profile) {
      form.reset({
        name: profile.name ?? '',
        phone: profile.phone ?? '',
      })
    }
  }, [profile, form])

  function handleSubmit(values: ProfileFormValues) {
    updateProfile({ name: values.name, phone: values.phone || undefined })
  }

  const role = profile ? (ROLE_LABEL[profile.role] ?? profile.role) : ''

  return (
    <PageWrapper>
      <PageHeader title="My profile" description="Manage your personal details and account security." />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {isLoading ? (
          <Skeleton className="h-96 w-full rounded-2xl" />
        ) : !profile ? (
          <StateView art="error" title="Could not load your profile" message="Check your connection and try again." action={{ label: 'Retry', onClick: () => void refetch() }} />
        ) : (
          <Panel>
            <h2 className="text-base font-bold">Personal information</h2>
            <div className="my-4 flex items-center gap-3">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="text-lg">{getInitials(profile.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-bold">{profile.name ?? '—'}</p>
                <p className="mb-1 text-sm text-muted-foreground">{role}</p>
                <RecordStatusPill status={profile.status} />
              </div>
            </div>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full name</FormLabel>
                      <FormControl>
                        <Input className="h-11" autoComplete="name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <label htmlFor="profile-email" className="text-sm font-medium">Email</label>
                  <Input id="profile-email" className="h-11 bg-secondary" readOnly value={profile.email ?? '—'} />
                </div>
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone number</FormLabel>
                      <FormControl>
                        <Input className="h-11" type="tel" autoComplete="tel" placeholder="+2348012345678" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <label htmlFor="profile-role" className="text-sm font-medium">Role</label>
                  <Input id="profile-role" className="h-11 bg-secondary" readOnly value={role} />
                </div>
                <Button type="submit" className="min-h-11 self-start" disabled={saving}>
                  {saving ? 'Saving…' : 'Save profile'}
                </Button>
              </form>
            </Form>
          </Panel>
        )}
        <ChangePasswordCard />
      </div>
    </PageWrapper>
  )
}
