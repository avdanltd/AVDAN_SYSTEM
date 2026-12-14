import type { Leg } from '../types'

/** "3.2 km by road · 9 min", or "3.2 km in a straight line" when no road route was available. */
export function describeLeg(leg: Leg | null): string {
  if (!leg) return 'Not available (location missing)'
  const km = leg.distance_m < 1000 ? `${leg.distance_m} m` : `${(leg.distance_m / 1000).toFixed(1)} km`
  if (leg.method === 'road') {
    const mins = leg.duration_s != null ? ` · ${Math.max(1, Math.round(leg.duration_s / 60))} min` : ''
    return `${km} by road${mins}`
  }
  return `${km} in a straight line`
}

export function mapsLink(lat: number | null, lng: number | null): string | null {
  return lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : null
}
