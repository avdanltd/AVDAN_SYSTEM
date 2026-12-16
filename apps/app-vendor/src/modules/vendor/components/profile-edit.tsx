import { useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { z } from 'zod'
import { ActionBar, Btn, Field, LinkBtn, Txt, useSession, useUpdateProfile } from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'
import { Panel, ProfileFrame } from './profile-kit'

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
  const router = useRouter()
  const online = useOnline()
  const { mutate: save, isPending } = useUpdateProfile(() => router.back())
  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const dirty = name !== (user?.name ?? '') || phone !== (user?.phone ?? '')

  const handleSave = () => {
    const result = profileSchema.safeParse({ name, phone })
    if (!result.success) {
      const next: Record<string, string> = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0]
        if (typeof key === 'string' && !next[key]) next[key] = issue.message
      }
      setErrors(next)
      return
    }
    setErrors({})
    // Only send what changed: phone is uniqueness-checked server-side.
    const payload: { name?: string; phone?: string } = {}
    if (result.data.name !== user?.name) payload.name = result.data.name
    if (result.data.phone !== user?.phone) payload.phone = result.data.phone
    save(payload)
  }

  return (
    <ProfileFrame
      title="Edit your profile"
      footer={
        <ActionBar>
          <Btn label="Save changes" busy={isPending} busyLabel="Saving" disabled={!dirty || !online} onPress={handleSave} />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Cancel" size={15} onPress={() => router.back()} />
          </View>
        </ActionBar>
      }
    >
      <Panel>
        <Field
          label="Full name"
          icon="user"
          value={name}
          onChangeText={(v) => { setName(v); setErrors({}) }}
          placeholder="e.g. Chidi Okonkwo"
          autoCapitalize="words"
          returnKeyType="next"
          error={errors.name}
        />
        <Field
          label="Phone number"
          icon="phone"
          value={phone}
          onChangeText={(v) => { setPhone(v); setErrors({}) }}
          placeholder="+2348012345678"
          keyboardType="phone-pad"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleSave}
          error={errors.phone}
        />
        <View style={{ gap: 6 }}>
          <Txt bold style={{ fontSize: 14 }}>Email</Txt>
          <Txt color="muted">{user?.email ?? '—'}</Txt>
          <Txt variant="caption" color="muted">
            Your email is used to sign in and cannot be changed here. Ask AVDAN support if it needs updating.
          </Txt>
        </View>
      </Panel>
    </ProfileFrame>
  )
}
