'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { ChevronRight, Landmark, Wallet } from 'lucide-react'
import { toast } from '@avdan/ui'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Separator,
  ContactSupport,
  SignOutDialog,
} from '@avdan/ui'
import { CONTACT_EMAILS } from '@avdan/types'

import { useSession } from '@/modules/auth/hooks/use-session'
import { useRiderProfile } from '@/modules/rider/hooks/use-availability'
import { useLogout } from '@/modules/auth/hooks/use-logout'
import { authService } from '@/modules/auth/services/auth.service'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { ROUTES } from '@/config/routes'
import { ChangePasswordCard } from './change-password-card'

const profileSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().optional(),
})

type ProfileFormValues = z.infer<typeof profileSchema>

export function ProfilePage() {
  const { user } = useSession()
  const setUser = useAuthStore((s) => s.setUser)
  const { mutate: logout, isPending: isLoggingOut } = useLogout()
  const [signOutOpen, setSignOutOpen] = useState(false)
  const { data: riderProfile } = useRiderProfile()

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  })

  const { mutate: update, isPending: isUpdating } = useMutation({
    mutationFn: (v: ProfileFormValues) => authService.updateMe(v),
    onSuccess: (updated) => {
      setUser(updated)
      toast.success('Profile updated')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <h1 className="text-lg font-semibold">Profile</h1>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Account Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Email</span>
            <span>{user?.email ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Role</span>
            <span className="capitalize">{user?.role ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Customer rating</span>
            <span>
              {riderProfile && (riderProfile.review_count ?? 0) > 0
                ? `★ ${(riderProfile.rating ?? 0).toFixed(1)} (${riderProfile.review_count})`
                : 'No ratings yet'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Status</span>
            <span className="capitalize">{user?.status ?? '—'}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Edit Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((v) => update(v))} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Your name" {...field} />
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
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input placeholder="+234..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isUpdating}>
                {isUpdating ? 'Saving…' : 'Save Changes'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Link href={ROUTES.earnings}>
        <Card className="transition-colors hover:bg-secondary/50">
          <CardContent className="flex items-center gap-3 p-4">
            <Wallet className="h-4 w-4 text-primary" />
            <span className="flex-1 text-sm font-medium">Earnings</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      <Link href={ROUTES.payoutAccount}>
        <Card className="transition-colors hover:bg-secondary/50">
          <CardContent className="flex items-center gap-3 p-4">
            <Landmark className="h-4 w-4 text-primary" />
            <span className="flex-1 text-sm font-medium">Payout Account</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      <Separator />

      <ChangePasswordCard />

      <Button
        variant="destructive"
        className="w-full"
        onClick={() => setSignOutOpen(true)}
        disabled={isLoggingOut}
      >
        {isLoggingOut ? 'Signing out…' : 'Sign Out'}
      </Button>
      <SignOutDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        loading={isLoggingOut}
        onConfirm={() => logout()}
      />
      <ContactSupport email={CONTACT_EMAILS.business} audience="Riders" chatHref="/support" />
    </div>
  )
}
