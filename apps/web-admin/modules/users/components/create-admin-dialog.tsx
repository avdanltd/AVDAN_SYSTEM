'use client'

import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import {
  Button,
  FilterSelect,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Notice,
  ResponsiveDialog,
} from '@avdan/ui'
import { useCreateAdmin } from '../hooks/use-create-admin'

const createAdminSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().optional(),
  role: z.enum(['admin', 'support', 'agent', 'rider']),
})

type CreateAdminFormValues = z.infer<typeof createAdminSchema>

const STAFF_ROLES: { value: CreateAdminFormValues['role']; label: string }[] = [
  { value: 'support', label: 'Support' },
  { value: 'admin', label: 'Admin' },
  { value: 'agent', label: 'Hub agent' },
  { value: 'rider', label: 'Rider' },
]

/** Mount only while open, so each invitation starts from an empty form. */
export function CreateAdminDialog({ onClose }: { onClose: () => void }) {
  const id = useId()
  const { mutate, isPending, error } = useCreateAdmin()

  const form = useForm<CreateAdminFormValues>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: { name: '', email: '', phone: '', role: 'support' },
  })

  function handleSubmit(values: CreateAdminFormValues) {
    if (isPending) return
    mutate({ ...values, phone: values.phone?.trim() || undefined }, { onSuccess: onClose })
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title="Create staff"
      description="Creates the account and emails them a link to set their own password. The link expires, and you can resend or revoke it from the Users list."
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form={id} className="min-h-11" disabled={isPending}>
            {isPending ? 'Creating…' : 'Create & send invite'}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={id} onSubmit={form.handleSubmit(handleSubmit)} noValidate className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full name</FormLabel>
                <FormControl>
                  <Input className="h-11" autoComplete="off" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input className="h-11" type="email" autoComplete="off" placeholder="name@avdanstore.com" {...field} />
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
                <FormLabel>Phone (optional)</FormLabel>
                <FormControl>
                  <Input className="h-11" type="tel" autoComplete="off" placeholder="08012345678" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="role"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Role</FormLabel>
                <FilterSelect label="Role" value={field.value} onChange={field.onChange} options={STAFF_ROLES} className="w-full" />
                <FormMessage />
              </FormItem>
            )}
          />
          {error && (
            <Notice tone="red" urgent>
              {error.message}
            </Notice>
          )}
        </form>
      </Form>
    </ResponsiveDialog>
  )
}
