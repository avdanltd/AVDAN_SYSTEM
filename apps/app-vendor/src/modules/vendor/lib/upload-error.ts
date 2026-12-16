/**
 * Words an upload failure for a vendor. A failed network call surfaces as the platform's own
 * text ("fetch failed: java.net.UnknownHostException ..."), which says nothing useful to them.
 */
export function uploadErrorMessage(e: unknown): string {
  const text = e instanceof Error ? e.message : ''
  if (!text || /fetch failed|network request failed|unknownhost|unable to resolve|failed to connect|timed? ?out|socket/i.test(text)) {
    return 'We could not upload the photo. Check your connection and try again.'
  }
  return text
}
