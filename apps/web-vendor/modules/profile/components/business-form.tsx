'use client'

import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button, Input, Textarea } from '@avdan/ui'
import { NIGERIA_STATES, addressFromApi, lgasForState, EMPTY_ADDRESS, type AddressValue } from '@avdan/types'

import { addressErrors, type AddressErrors } from '../lib/address'
import { useUpdateVendor, useVendorProfile } from '../hooks/use-profile'
import { FormSkeleton } from './account-form'
import { Field, NativeSelect, describedBy } from './field'
import { LogoField } from './logo-field'
import { Notice } from '@/components/ui-vendor'
import { PickupPin } from './pickup-pin'

const schema = z.object({
  name: z.string().trim().min(2, 'Business name is required.'),
  description: z.string().trim().max(1000, 'Keep the description under 1,000 characters.'),
})
type Values = z.infer<typeof schema>

export function BusinessForm() {
  const { data: vendor, isLoading, isError, refetch } = useVendorProfile()
  const update = useUpdateVendor()
  const logoSave = useUpdateVendor({ quiet: true })
  const pinSave = useUpdateVendor({ quiet: true })
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', description: '' } })
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const [errors, setErrors] = useState<AddressErrors>({})

  // Fill from the server once per vendor, and again after a full save. Refetches in between (after
  // the pin or logo saves on its own) must not overwrite what is being typed.
  const hydratedFor = useRef<string | null>(null)
  useEffect(() => {
    if (vendor && hydratedFor.current !== vendor.id) {
      hydratedFor.current = vendor.id
      form.reset({ name: vendor.name ?? '', description: vendor.description ?? '' })
      setAddress(addressFromApi(vendor))
    }
  }, [vendor, form])

  if (isLoading) return <FormSkeleton rows={5} />
  if (isError && !vendor) {
    return (
      <Notice tone="red" urgent action={<Button variant="outline" className="min-h-11" onClick={() => void refetch()}>Retry</Button>}>
        We could not load your business details.
      </Notice>
    )
  }

  const set = (patch: Partial<AddressValue>) => {
    setAddress((a) => ({ ...a, ...patch }))
    setErrors({})
  }
  const lgas = lgasForState(address.state)
  const legacy = !!vendor?.address && !vendor.street

  function onSubmit(values: Values) {
    const found = addressErrors(address)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      // Focus the first invalid control, in reading order.
      const first = (['street', 'city', 'state', 'lga'] as const).find((k) => found[k])
      if (first) document.getElementById(`biz-${first}`)?.focus()
      return
    }
    const hasAddress = address.street.trim() !== ''
    update.mutate(
      {
        name: values.name,
        description: values.description || undefined,
        ...(hasAddress
          ? {
              street: address.street.trim(),
              city: address.city.trim(),
              state: address.state,
              lga: address.lga,
              landmark: address.landmark.trim() || undefined,
            }
          : {}),
      },
      { onSuccess: () => { hydratedFor.current = null } },
    )
  }

  const nameErr = form.formState.errors.name?.message
  const descErr = form.formState.errors.description?.message

  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
      {update.isError && <Notice tone="red" urgent>Changes couldn&apos;t be saved. {update.error.message}</Notice>}
      {logoSave.isError && <Notice tone="red" urgent>The logo could not be saved. Please try again.</Notice>}

      <LogoField
        logoUrl={vendor?.logo_url}
        name={vendor?.name ?? ''}
        saving={logoSave.isPending}
        onChange={(url) => logoSave.mutate({ logo_url: url })}
      />

      <Field id="biz-name" label="Business name" error={nameErr}>
        <Input id="biz-name" className="min-h-11" aria-invalid={!!nameErr} aria-describedby={describedBy('biz-name', undefined, nameErr)} {...form.register('name')} />
      </Field>
      <Field id="biz-desc" label="Business description" hint="Customers read this on your store page. AVDAN needs it to review your store." error={descErr}>
        <Textarea id="biz-desc" rows={4} placeholder="What does your store offer?" aria-invalid={!!descErr} aria-describedby={describedBy('biz-desc', 'h', descErr)} {...form.register('description')} />
      </Field>

      <hr className="border-border" />
      <div>
        <h3 className="text-base font-bold text-foreground">Pickup location</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This is where riders collect your goods and it sets the delivery fee your customers pay. Customers also see your
          town and state.
        </p>
      </div>

      {legacy && (
        <Notice tone="gold">
          Saved address: {vendor?.address}. Please re-enter the address in the fields below.
        </Notice>
      )}

      <Field id="biz-street" label="Street address" hint="House number and street" error={errors.street}>
        <Input id="biz-street" className="min-h-11" maxLength={200} autoComplete="address-line1" placeholder="e.g. 12 Adeola Odeku Street" value={address.street} aria-invalid={!!errors.street} aria-describedby={describedBy('biz-street', 'h', errors.street)} onChange={(e) => set({ street: e.target.value })} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="biz-city" label="City" error={errors.city}>
          <Input id="biz-city" className="min-h-11" maxLength={100} autoComplete="address-level2" placeholder="e.g. Ikeja" value={address.city} aria-invalid={!!errors.city} aria-describedby={describedBy('biz-city', undefined, errors.city)} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <Field id="biz-landmark" label="Landmark (optional)" hint="Helps riders find the entrance">
          <Input id="biz-landmark" className="min-h-11" maxLength={200} placeholder="Nearby landmark" value={address.landmark} aria-describedby="biz-landmark-hint" onChange={(e) => set({ landmark: e.target.value })} />
        </Field>
        <Field id="biz-state" label="State" error={errors.state}>
          <NativeSelect
            id="biz-state"
            value={address.state}
            aria-invalid={!!errors.state}
            aria-describedby={describedBy('biz-state', undefined, errors.state)}
            // A new State clears the Local government so a mismatched pair can never be saved.
            onChange={(e) => set({ state: e.target.value, lga: '' })}
          >
            <option value="">Select state</option>
            {NIGERIA_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="biz-lga" label="Local government area" error={errors.lga}>
          <NativeSelect
            id="biz-lga"
            value={address.lga}
            disabled={!address.state}
            aria-invalid={!!errors.lga}
            aria-describedby={describedBy('biz-lga', undefined, errors.lga)}
            onChange={(e) => set({ lga: e.target.value })}
          >
            <option value="">{address.state ? 'Select LGA' : 'Select a state first'}</option>
            {lgas.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <PickupPin
        lat={vendor?.lat}
        lng={vendor?.lng}
        city={vendor?.city}
        state={vendor?.state}
        onSave={(coords) => pinSave.mutateAsync(coords)}
      />

      <div className="flex justify-end">
        <Button type="submit" className="min-h-11" disabled={update.isPending}>
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
