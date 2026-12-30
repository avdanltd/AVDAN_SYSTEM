'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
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
  UserStatusBadge,
  toast,
  ContactSupport,
} from '@avdan/ui'
import { CONTACT_EMAILS } from '@avdan/types'
import { Loader2 } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { useSession } from '@/modules/auth/hooks/use-session'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { User as UserType } from '@/modules/auth/services/auth.service'
import { Crumbs, PageHead } from '@/components/common/page-head'
import { ROUTES } from '@/config/routes'
import { SavedAddresses } from './saved-addresses'
import { ChangePasswordCard } from './change-password-card'
import { DeleteAccountCard } from './delete-account-card'

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().min(10, 'Enter a valid phone number').optional().or(z.literal('')),
})

type ProfileInput = z.infer<typeof profileSchema>

function getInitials(name: string | null | undefined): string {
  if (!name) return 'U'
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function ProfilePage() {
  const { user } = useSession()
  const setUser = useAuthStore((s) => s.setUser)

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
    },
  })

  // Sync form when user loads
  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name ?? '',
        phone: user.phone ?? '',
      })
    }
  }, [user, form])

  const { mutate: updateProfile, isPending } = useMutation({
    mutationFn: (data: ProfileInput) =>
      apiClient.patch<UserType>('/auth/me', data),
    onSuccess: (updated) => {
      setUser(updated)
      toast.success('Profile updated successfully')
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile')
    },
  })

  function onSubmit(data: ProfileInput) {
    updateProfile(data)
  }

  const box = 'rounded-[20px] border border-border bg-background p-6 max-sm:p-5'
  return (
    <div>
      <Crumbs items={[{ label: 'Home', href: ROUTES.home }, { label: 'Profile' }]} />
      <PageHead title="My profile" intro="Manage your details, saved addresses and password." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="space-y-6">
          <section className={`${box} space-y-5`}>
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="bg-accent text-lg font-bold text-info">{getInitials(user?.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h2 className="truncate text-[1.3rem] font-bold tracking-[-0.02em]">{user?.name ?? '—'}</h2>
                {user?.status && <UserStatusBadge status={user.status} />}
              </div>
            </div>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full name</FormLabel>
                      <FormControl>
                        <Input placeholder="Your full name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none" htmlFor="profile-email">Email address</label>
                  <Input id="profile-email" value={user?.email ?? ''} disabled className="bg-muted text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">Your email address can’t be changed.</p>
                </div>
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone number</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 08012345678" type="tel" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={isPending} className="h-[54px] w-full rounded-xl text-[1.03rem] font-bold">
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Save changes'
                  )}
                </Button>
              </form>
            </Form>
          </section>
          <SavedAddresses />
        </div>

        <div className="space-y-6">
          <ChangePasswordCard />
          <DeleteAccountCard />
          <ContactSupport email={CONTACT_EMAILS.customer} chatHref="/support" />
        </div>
      </div>
    </div>
  )
}
