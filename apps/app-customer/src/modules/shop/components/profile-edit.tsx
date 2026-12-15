import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { z } from 'zod'
import { ActionBar, Btn, Field, Toolbar, Txt, initials, useDesign, useSession, useUpdateProfile } from '@avdan/mobile'

const EDGE = 18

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
  const { t } = useDesign()
  const router = useRouter()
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
    // Only send what actually changed: phone is uniqueness-checked server-side and a no-op resend
    // would still hit that check.
    const payload: { name?: string; phone?: string } = {}
    if (result.data.name !== user?.name) payload.name = result.data.name
    if (result.data.phone !== user?.phone) payload.phone = result.data.phone
    save(payload)
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Edit profile" onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center' }}>
            <View style={[styles.avatar, { backgroundColor: t.faint }]}>
              <Txt bold color="blue" style={{ fontSize: 26 }}>{initials(user?.name, 'A')}</Txt>
            </View>
          </View>
          <Field
            label="Full name"
            icon="user"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Amaka Obi"
            autoCapitalize="words"
            returnKeyType="next"
            error={errors.name}
          />
          <Field
            label="Email address"
            icon="lock"
            value={user?.email ?? ''}
            editable={false}
            accessibilityHint="Your email is used to sign in and cannot be changed here"
          />
          <Field
            label="Phone number"
            icon="phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="+2348012345678"
            keyboardType="phone-pad"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSave}
            error={errors.phone}
          />
          <Txt variant="caption" color="muted">
            Your email is used to sign in and cannot be changed here. Ask an administrator if it needs updating.
          </Txt>
        </ScrollView>
        <ActionBar>
          <Btn label="Save changes" busy={isPending} busyLabel="Saving" disabled={!dirty} onPress={handleSave} />
        </ActionBar>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 26, gap: 18 },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
})
