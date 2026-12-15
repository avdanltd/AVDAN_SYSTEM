import { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import * as Location from 'expo-location'
import { z } from 'zod'
import { EMPTY_ADDRESS, NIGERIA_STATES, addressProblem, lgasForState, type AddressValue } from '@avdan/types'
import { ActionBar, Btn, Field, Icon, Notice, Sheet, Toolbar, Txt, toast, useDesign } from '@avdan/mobile'

/** Where and who: everything the order needs to reach the customer's door. */
export interface DeliveryDetails {
  address: AddressValue
  /** Who the rider calls on arrival. */
  phone: string
  coords: { lat: number; lng: number } | null
}

export const EMPTY_DELIVERY: DeliveryDetails = { address: EMPTY_ADDRESS, phone: '', coords: null }

const phoneSchema = z.string().trim().regex(/^\+?[0-9]{7,15}$/, 'Enter a valid phone number, e.g. +2348012345678')

/** A problem per field, empty when the details are complete. */
export function deliveryProblems(d: DeliveryDetails): Partial<Record<'address' | 'phone' | 'location', string>> {
  const out: Partial<Record<'address' | 'phone' | 'location', string>> = {}
  const addr = addressProblem(d.address, { requireAll: true })
  if (addr) out.address = addr
  const phone = phoneSchema.safeParse(d.phone)
  if (!phone.success) out.phone = phone.error.issues[0]?.message ?? 'Enter a valid phone number'
  if (!d.coords) out.location = 'Share your delivery location so we can price delivery by distance.'
  return out
}

/** Searchable single-choice list in a sheet (state, local government). */
function ChoiceSheet({
  visible,
  title,
  options,
  selected,
  onClose,
  onPick,
}: {
  visible: boolean
  title: string
  options: readonly string[]
  selected: string
  onClose: () => void
  onPick: (value: string) => void
}) {
  const { t, touch } = useDesign()
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.toLowerCase().includes(q)) : options
  }, [options, query])
  const close = () => {
    setQuery('')
    onClose()
  }
  return (
    <Sheet visible={visible} title={title} onClose={close}>
      <Field icon="search" placeholder="Search" value={query} onChangeText={setQuery} autoCorrect={false} />
      <View>
        {shown.map((o) => (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: o === selected }}
            onPress={() => {
              setQuery('')
              onPick(o)
            }}
            style={{ minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: t.line }}
          >
            <Txt bold={o === selected} style={{ flex: 1 }}>{o}</Txt>
            {o === selected ? <Icon name="check" size={18} color={t.blue} /> : null}
          </Pressable>
        ))}
        {shown.length === 0 ? <Txt color="muted">No match.</Txt> : null}
      </View>
    </Sheet>
  )
}

function PickerField({ label, value, placeholder, disabled, error, onPress }: { label: string; value: string; placeholder: string; disabled?: boolean; error?: boolean; onPress: () => void }) {
  const { t } = useDesign()
  return (
    <View style={{ gap: 7 }}>
      <Txt bold style={{ fontSize: 14 }}>{label}</Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: 48,
          borderWidth: 1,
          borderRadius: 14,
          paddingHorizontal: 13,
          borderColor: error ? t.red : t.line,
          backgroundColor: t.bg,
          opacity: disabled ? 0.55 : 1,
        }}
      >
        <Txt color={value ? 'ink' : 'muted'} numberOfLines={1} style={{ flex: 1 }}>{value || placeholder}</Txt>
        <Icon name="down" size={16} color={t.muted} />
      </Pressable>
    </View>
  )
}

/**
 * The "Delivery address" screen: structured address, who to call, and the device location that
 * prices delivery by distance. Saves back to checkout only once everything needed is present.
 */
export function CheckoutAddressEditor({ initial, onSave, onBack }: { initial: DeliveryDetails; onSave: (d: DeliveryDetails) => void; onBack: () => void }) {
  const { t } = useDesign()
  const [draft, setDraft] = useState<DeliveryDetails>(initial)
  const [shown, setShown] = useState(false)
  const [picker, setPicker] = useState<'state' | 'lga' | null>(null)
  const [locating, setLocating] = useState(false)
  const problems = deliveryProblems(draft)
  const set = (patch: Partial<AddressValue>) => setDraft((d) => ({ ...d, address: { ...d.address, ...patch } }))

  const locateMe = async () => {
    setLocating(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        toast.error('Location needed', 'Allow location access so we can price delivery by distance.')
        return
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      setDraft((d) => ({ ...d, coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } }))
    } catch {
      toast.error('Could not get your location', 'Check that location services are on and try again.')
    } finally {
      setLocating(false)
    }
  }

  const save = () => {
    setShown(true)
    if (Object.keys(problems).length > 0) return
    onSave({ ...draft, phone: draft.phone.trim(), address: { ...draft.address, street: draft.address.street.trim(), city: draft.address.city.trim(), landmark: draft.address.landmark.trim() } })
  }

  const a = draft.address
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Toolbar title="Delivery address" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Btn
          variant="secondary"
          icon="locate"
          label={draft.coords ? 'Location saved. Update it' : 'Use my location'}
          busy={locating}
          busyLabel="Locating…"
          onPress={() => void locateMe()}
        />
        {shown && problems.location ? <Txt variant="small" color="red" accessibilityLiveRegion="polite">{problems.location}</Txt> : null}
        <Field
          label="Street address"
          icon="pin"
          placeholder="House number and street"
          value={a.street}
          onChangeText={(street) => set({ street })}
          maxLength={200}
          autoComplete="street-address"
          textContentType="fullStreetAddress"
          returnKeyType="next"
        />
        <Field label="City" placeholder="Town or city" value={a.city} onChangeText={(city) => set({ city })} maxLength={100} returnKeyType="next" />
        <PickerField label="State" value={a.state} placeholder="Select state" onPress={() => setPicker('state')} />
        <PickerField
          label="Local government"
          value={a.lga}
          placeholder={a.state ? 'Select local government' : 'Select a state first'}
          disabled={!a.state}
          onPress={() => setPicker('lga')}
        />
        <Field label="Landmark (optional)" placeholder="Nearby building or bus stop" value={a.landmark} onChangeText={(landmark) => set({ landmark })} maxLength={200} />
        <Field
          label="Phone number"
          icon="phone"
          placeholder="+2348012345678"
          value={draft.phone}
          onChangeText={(phone) => setDraft((d) => ({ ...d, phone }))}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          error={shown ? problems.phone : undefined}
        />
        {shown && problems.address ? <Txt variant="small" color="red" accessibilityLiveRegion="polite">{problems.address}</Txt> : null}
        <Notice icon="info" tone="info">Your rider will use these details to find you.</Notice>
      </ScrollView>
      <ActionBar inset={false}>
        <Btn label="Save address" onPress={save} />
      </ActionBar>

      <ChoiceSheet
        visible={picker === 'state'}
        title="Select state"
        options={NIGERIA_STATES}
        selected={a.state}
        onClose={() => setPicker(null)}
        onPick={(state) => {
          set({ state, lga: state === a.state ? a.lga : '' })
          setPicker(null)
        }}
      />
      <ChoiceSheet
        visible={picker === 'lga'}
        title="Select local government"
        options={lgasForState(a.state)}
        selected={a.lga}
        onClose={() => setPicker(null)}
        onPick={(lga) => {
          set({ lga })
          setPicker(null)
        }}
      />
    </KeyboardAvoidingView>
  )
}
