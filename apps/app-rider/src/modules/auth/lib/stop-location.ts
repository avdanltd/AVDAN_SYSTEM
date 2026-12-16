import * as Location from 'expo-location'

import { LOCATION_TASK_NAME } from '@/tasks/location-task'

/** Stops background location sharing. Signing out must not leave the task running. */
export async function stopLocationUpdates(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME)) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME)
    }
  } catch {
    // Not available in this build (Expo Go): there is no background task to stop.
  }
}
