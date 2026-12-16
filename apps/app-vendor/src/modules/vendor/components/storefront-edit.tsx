import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Linking from 'expo-linking'
import * as Location from 'expo-location'
import { z } from 'zod'
import { ActionBar, Btn, Field, Icon, Notice, Txt, useDesign } from '@avdan/mobile'
import { NIGERIA_COUNTRY, NIGERIA_STATES, addressFromApi, addressProblem, lgasForState, type AddressValue } from '@avdan/types'

import { useOnline } from '../hooks/use-account'
import { useUpdateStorefront, useVendorProfile } from '../hooks/use-vendor'
import { useDiscardGuard } from './discard-guard'
import { LogoPicker } from './logo-picker'
import { ErrorBlock, LoadingBlocks, Panel, PickerModal, ProfileFrame } from './profile-kit'

// Mirrors UpdateVendorProfileRequest: name 1-255, description free text. The address is validated
// separately (see addressProblem) because it is a set of boxes, not one string.
const storefrontSchema = z.object({
  name: z.string().trim().min(1, 'Your store needs a name').max(255, 'Name is too long'),
  description: z.string().trim().max(2000, 'Description is too long'),
})

/** How long to wait for a GPS fix before telling the vendor it timed out. */
const FIX_TIMEOUT_MS = 20_000

type PinState = 'idle' | 'locating' | 'unsupported' | 'denied' | 'timeout' | 'error'

function SelectBox({ label, value, placeholder, disabled, onPress, error }: { label: string; value: string; placeholder: string; disabled?: boolean; onPress: () => void; error?: boolean }) {
  const { t } = useDesign()
  return (
    <View style={{ gap: 7 }}>
      <Txt bold style={{ fontSize: 14 }}>{label}</Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        disabled={disabled}
        onPress={onPress}
        style={[styles.select, { borderColor: error ? t.red : t.line, backgroundColor: t.bg, opacity: disabled ? 0.5 : 1 }]}
      >
        <Txt color={value ? 'ink' : 'muted'} style={{ flex: 1 }} numberOfLines={1}>{value || placeholder}</Txt>
        <Icon name="down" size={18} color={t.muted} />
      </Pressable>
    </View>
  )
}

export function StorefrontEdit() {
  const router = useRouter()
  const { t } = useDesign()
  const online = useOnline()
  const vendorQ = useVendorProfile()
  const vendor = vendorQ.data
  const { mutate: save, isPending } = useUpdateStorefront(() => leave())
  // The pickup pin is saved on its own the moment it is captured (form untouched).
  const { mutate: saveLocation, isPending: savingLocation } = useUpdateStorefront()

  const [name, setName] = useState<string | null>(null)
  const [description, setDescription] = useState<string | null>(null)
  const [addr, setAddr] = useState<AddressValue | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [picker, setPicker] = useState<'state' | 'lga' | null>(null)
  const [pin, setPin] = useState<PinState>('idle')
  const [canAskAgain, setCanAskAgain] = useState(true)

  const baseAddress = addressFromApi(vendor)
  const nameValue = name ?? vendor?.name ?? ''
  const descValue = description ?? vendor?.description ?? ''
  const address = addr ?? baseAddress

  const dirty =
    nameValue !== (vendor?.name ?? '') ||
    descValue !== (vendor?.description ?? '') ||
    JSON.stringify(address) !== JSON.stringify(baseAddress)
  const { sheet, leave } = useDiscardGuard(dirty, 'your storefront changes')

  const hasPin = vendor?.lat != null && vendor?.lng != null
  const legacy = !!vendor?.address && !vendor.street

  const pinCurrentLocation = async () => {
    setPin('locating')
    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        setPin('unsupported')
        return
      }
      const perm = await Location.requestForegroundPermissionsAsync()
      if (perm.status !== 'granted') {
        setCanAskAgain(perm.canAskAgain)
        setPin('denied')
        return
      }
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), FIX_TIMEOUT_MS)),
      ])
      if (!fix) {
        setPin('timeout')
        return
      }
      saveLocation(
        { lat: fix.coords.latitude, lng: fix.coords.longitude },
        { onSuccess: () => setPin('idle'), onError: () => setPin('error') },
      )
    } catch {
      setPin('error')
    }
  }

  if (vendorQ.isLoading) {
    return (
      <ProfileFrame title="Storefront">
        <LoadingBlocks rows={[110, 56, 120, 200]} />
      </ProfileFrame>
    )
  }
  if (vendorQ.isError && !vendor) {
    return (
      <ProfileFrame title="Storefront">
        <ErrorBlock title="Couldn’t load your storefront" onRetry={() => void vendorQ.refetch()} />
      </ProfileFrame>
    )
  }

  const handleSave = () => {
    const result = storefrontSchema.safeParse({ name: nameValue, description: descValue })
    const stateInvalid = address.state !== '' && !NIGERIA_STATES.includes(address.state)
    const addressIssue = stateInvalid
      ? 'Choose your state from the list.'
      : addressProblem(address, { requireAll: false })
    if (!result.success || addressIssue) {
      const next: Record<string, string> = {}
      if (!result.success) {
        for (const issue of result.error.issues) {
          const key = issue.path[0]
          if (typeof key === 'string' && !next[key]) next[key] = issue.message
        }
      }
      if (addressIssue) next.address = addressIssue
      setErrors(next)
      return
    }
    setErrors({})
    save({
      name: result.data.name,
      description: result.data.description || null,
      ...(address.street.trim()
        ? {
            street: address.street.trim(),
            city: address.city.trim(),
            state: address.state,
            lga: address.lga,
            landmark: address.landmark.trim() || undefined,
          }
        : {}),
    })
  }

  const setAddress = (patch: Partial<AddressValue>) => setAddr({ ...address, ...patch })

  const pinNotice = (() => {
    switch (pin) {
      case 'locating':
        return <Notice tone="info" icon="locate">Finding your location. Stand at the spot riders will collect from.</Notice>
      case 'unsupported':
        return <Notice tone="warn" icon="info">Location is switched off or not available on this phone. Turn it on in Settings, then try again.</Notice>
      case 'denied':
        return (
          <View style={{ gap: 8 }}>
            <Notice tone="danger" icon="info">
              Location access was denied. {canAskAgain ? 'Allow it when asked to pin your pickup point.' : 'Allow it for AVDAN in Settings to pin your pickup point.'}
            </Notice>
            {!canAskAgain ? <Btn small variant="secondary" label="Open Settings" onPress={() => void Linking.openSettings()} /> : null}
          </View>
        )
      case 'timeout':
        return <Notice tone="warn" icon="clock">We could not get a location fix in time. Move somewhere with a clearer sky signal and try again.</Notice>
      case 'error':
        return <Notice tone="danger" icon="info">We could not save your pickup location. Please try again.</Notice>
      default:
        return hasPin ? (
          <Notice tone="ok" icon="verified">
            Pickup pin saved ({Number(vendor?.lat).toFixed(5)}, {Number(vendor?.lng).toFixed(5)}).
          </Notice>
        ) : (
          <Notice tone="warn" icon="info">
            Pickup pin is missing. Without it customers are charged only the flat delivery fee. Share your location at the actual pickup point.
          </Notice>
        )
    }
  })()

  const locating = pin === 'locating' || savingLocation

  return (
    <ProfileFrame
      title="Storefront"
      footer={
        <ActionBar>
          <View style={styles.pair}>
            <Btn variant="secondary" label="Cancel" onPress={() => router.back()} style={{ flex: 1 }} />
            <Btn
              label="Save storefront"
              busy={isPending}
              busyLabel="Saving"
              disabled={!dirty || !online}
              onPress={handleSave}
              style={{ flex: 1.4 }}
            />
          </View>
        </ActionBar>
      }
    >
      <Panel title="Store identity">
        <LogoPicker logoUrl={vendor?.logo_url} />
        <Field
          label="Store name"
          value={nameValue}
          onChangeText={(v) => { setName(v); setErrors({}) }}
          placeholder="e.g. TechHub Electronics"
          error={errors.name}
        />
        <Field
          label="About your store"
          value={descValue}
          onChangeText={(v) => { setDescription(v); setErrors({}) }}
          placeholder="Tell customers what you sell and what makes you different."
          multiline
          textAlignVertical="top"
          style={{ minHeight: 84 }}
          error={errors.description}
        />
      </Panel>

      <Panel title="Pickup address">
        <Txt variant="small" color="muted">
          This is where riders collect your goods and it sets the delivery fee, so it must be the place goods are actually picked up from. Customers see only your town and state.
        </Txt>
        {legacy ? (
          <Notice tone="warn" icon="info">
            Your saved address is “{vendor?.address}”. Please re-enter it in the boxes below.
          </Notice>
        ) : null}
        <Field
          label="Street number and name"
          value={address.street}
          onChangeText={(v) => { setAddress({ street: v }); setErrors({}) }}
          placeholder="e.g. 12 Adeola Odeku Street"
          maxLength={200}
        />
        <Field
          label="Town / City"
          value={address.city}
          onChangeText={(v) => { setAddress({ city: v }); setErrors({}) }}
          placeholder="e.g. Sango-Ota"
          maxLength={100}
        />
        <View style={{ gap: 7 }}>
          <Txt bold style={{ fontSize: 14 }}>Country</Txt>
          <View style={[styles.select, { borderColor: t.line, backgroundColor: t.soft }]}>
            <Txt style={{ flex: 1 }}>{NIGERIA_COUNTRY}</Txt>
          </View>
        </View>
        <SelectBox
          label="State"
          value={address.state}
          placeholder="Select state"
          error={!!errors.address && !address.state}
          onPress={() => setPicker('state')}
        />
        <SelectBox
          label="Local government"
          value={address.lga}
          placeholder={address.state ? 'Select local government' : 'Select a state first'}
          disabled={!address.state}
          onPress={() => setPicker('lga')}
        />
        <Field
          label="Landmark (optional)"
          value={address.landmark}
          onChangeText={(v) => { setAddress({ landmark: v }); setErrors({}) }}
          placeholder="e.g. Opposite the market"
          maxLength={200}
        />
        {errors.address ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">{errors.address}</Txt> : null}
      </Panel>

      <Panel title="Pickup location">
        {pinNotice}
        <View style={[styles.map, { backgroundColor: t.soft }]}>
          <Icon name={hasPin ? 'pin' : 'locate'} size={34} color={hasPin ? t.green : t.muted} />
        </View>
        <Btn
          variant="secondary"
          icon="locate"
          label={hasPin ? 'Update my location' : 'Use my current location'}
          busy={locating}
          busyLabel="Locating"
          disabled={!online}
          onPress={() => void pinCurrentLocation()}
        />
      </Panel>

      <Panel title="Store link">
        <Txt variant="small" selectable>avdanstore.com/vendors/{vendor?.slug ?? '—'}</Txt>
        <Txt variant="caption" color="muted">The link was generated when you registered and cannot be changed here.</Txt>
      </Panel>

      <PickerModal
        visible={picker === 'state'}
        title="Select state"
        options={NIGERIA_STATES.map((s) => ({ key: s, label: s }))}
        selected={address.state}
        searchPlaceholder="Search states"
        onClose={() => setPicker(null)}
        onSelect={(s) => {
          setAddress(s === address.state ? {} : { state: s, lga: '' })
          setErrors({})
          setPicker(null)
        }}
      />
      <PickerModal
        visible={picker === 'lga'}
        title="Select local government"
        options={lgasForState(address.state).map((s) => ({ key: s, label: s }))}
        selected={address.lga}
        searchPlaceholder="Search local governments"
        onClose={() => setPicker(null)}
        onSelect={(l) => {
          setAddress({ lga: l })
          setErrors({})
          setPicker(null)
        }}
      />
      {sheet}
    </ProfileFrame>
  )
}

const styles = StyleSheet.create({
  select: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, minHeight: 48, paddingHorizontal: 13 },
  pair: { flexDirection: 'row', gap: 10 },
  map: { height: 96, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
})
