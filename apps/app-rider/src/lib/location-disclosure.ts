import * as SecureStore from 'expo-secure-store'

const KEY = 'avdan_rider_location_disclosure_v1'

/**
 * Whether this rider has agreed to the in-app location disclosure. Google Play and the App Store
 * both require that background location is explained in the app, and agreed to, before the system
 * permission is asked for. Bump the key's version if the wording changes materially.
 */
export async function hasAgreedToLocationDisclosure(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(KEY)) === '1'
  } catch {
    return false
  }
}

export async function recordLocationDisclosureAgreed(): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, '1')
  } catch {
    // If it cannot be saved the rider is simply shown the disclosure again next time.
  }
}
