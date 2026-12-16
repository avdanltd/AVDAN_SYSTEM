'use client'

import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import {
  Button,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Notice,
  ResponsiveDialog,
} from '@avdan/ui'
import { useCreateHub } from '@/modules/users/hooks/use-hubs'
import type { Hub } from '@/modules/users/types'
import { useUpdateHub } from '../hooks/use-hub-actions'

const hubSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name of at least 2 characters'),
  capacity: z.coerce
    .number()
    .int('Capacity must be a whole number')
    .min(1, 'Capacity must be at least 1')
    .max(1_000_000, 'Capacity cannot be more than 1,000,000'),
})

type HubFormValues = z.infer<typeof hubSchema>

/** Create a hub, or edit one when `hub` is given. Mount it only while open. */
export function HubFormDialog({ hub, onClose }: { hub: Hub | null; onClose: () => void }) {
  const id = useId()
  const create = useCreateHub()
  const update = useUpdateHub()
  const pending = create.isPending || update.isPending
  const error = create.error ?? update.error
  const form = useForm<HubFormValues>({
    resolver: zodResolver(hubSchema),
    defaultValues: { name: hub?.name ?? '', capacity: hub?.capacity ?? 100 },
  })

  function submit(values: HubFormValues) {
    if (pending) return
    if (hub) update.mutate({ id: hub.id, data: values }, { onSuccess: onClose })
    else create.mutate(values, { onSuccess: onClose })
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={hub ? 'Edit hub' : 'Create hub'}
      description={hub ? 'Change the name or how many orders this hub can handle.' : 'Add a new agent hub.'}
      footer={
        <>
          <Button variant="outline" className="min-h-11" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form={id} className="min-h-11" disabled={pending}>
            {pending ? 'Saving…' : hub ? 'Save changes' : 'Create hub'}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={id} onSubmit={form.handleSubmit(submit)} noValidate className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hub name</FormLabel>
                <FormControl>
                  <Input className="h-11" placeholder="e.g. Lagos Island Hub" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="capacity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max concurrent orders</FormLabel>
                <FormControl>
                  <Input className="h-11" type="number" inputMode="numeric" min={1} {...field} />
                </FormControl>
                <FormDescription>How many orders this hub can handle at the same time.</FormDescription>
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
