import { useState } from 'react'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { Btn, Field, Notice, Txt, authService, toast, useAuthStore, useSession } from '@avdan/mobile'
import { z } from 'zod'

import { ScreenFrame } from '@/components/screen-frame'

// Matches what PATCH /auth/me accepts (UpdateProfileRequest: name, phone).
const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{7,15}$/, 'Enter a valid phone number, e.g. +2348012345678'),
})

export function ProfileEdit() {
  const { user } = useSession()
  const setUser = useAuthStore((s) => s.setUser)
  const router = useRouter()

  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [errors, setErrors] = useState<{ name?: string; phone?: string; server?: string }>({})

  const save = useMutation({
    mutationFn: (payload: { name?: string; phone?: string }) => authService.updateMe(payload),
    networkMode: 'always',
    onSuccess: (updated) => {
      setUser(updated)
      toast.success('Profile updated', 'Your changes have been saved.')
      router.back()
    },
    // The backend rejects a phone already claimed by another account and says so.
    onError: (e: Error) => setErrors({ server: e.message || 'Could not save your changes. Please try again.' }),
  })

  const dirty = name !== (user?.name ?? '') || phone !== (user?.phone ?? '')

  const handleSave = () => {
    const result = profileSchema.safeParse({ name, phone })
    if (!result.success) {
      const next: { name?: string; phone?: string } = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0]
        if ((key === 'name' || key === 'phone') && !next[key]) next[key] = issue.message
      }
      setErrors(next)
      return
    }
    setErrors({})
    // Only send what actually changed — phone is uniqueness-checked server-side and a
    // no-op resend would still hit that check.
    const payload: { name?: string; phone?: string } = {}
    if (result.data.name !== user?.name) payload.name = result.data.name
    if (result.data.phone !== user?.phone) payload.phone = result.data.phone
    save.mutate(payload)
  }

  return (
    <ScreenFrame title="Edit profile">
      <Txt variant="small" color="muted">Update your rider account details.</Txt>
      {errors.server ? <Notice tone="danger" icon="alert">{errors.server}</Notice> : null}
      <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" error={errors.name} />
      <Field
        label="Phone number"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={handleSave}
        placeholder="+2348012345678"
        error={errors.phone}
      />
      <Field label="Email address" value={user?.email ?? ''} editable={false} />
      <Txt variant="caption" color="muted">Your email is used to sign in. It is managed by the AVDAN team.</Txt>
      <Btn label="Save changes" busy={save.isPending} busyLabel="Saving…" disabled={!dirty} onPress={handleSave} />
      <Btn label="Cancel" variant="secondary" onPress={() => router.back()} />
    </ScreenFrame>
  )
}
