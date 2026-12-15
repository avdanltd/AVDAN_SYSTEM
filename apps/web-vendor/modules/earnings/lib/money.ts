/** Reads the machine-readable code off an API error, if it carries one. */
export function errorCode(err: unknown): string | null {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code
    return typeof code === 'string' ? code : null
  }
  return null
}

/** True when the request never got an answer (offline, timeout, dropped), so the outcome is unknown. */
export function isUnknownOutcome(err: unknown): boolean {
  return !(err && typeof err === 'object' && 'status' in err)
}
