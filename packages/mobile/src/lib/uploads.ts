import { apiClient } from './api-client'

/**
 * Client half of the presigned-upload flow.
 *
 * The bytes go straight from the device to R2 — they never pass through our API — so a large
 * photo costs the backend no memory and no request time. The API's only job is deciding whether
 * this caller may write to that prefix, and choosing the object key.
 */

export type UploadPrefix = 'products' | 'vendor-logos' | 'qa-evidence'

interface PresignResponse {
  upload_url: string
  key: string
  /** Durable CDN URL. Null for private prefixes, which need a presigned read instead. */
  public_url: string | null
  content_type: string
  expires_in: number
}

export interface UploadResult {
  key: string
  publicUrl: string | null
}

/** Mirrors the server's allow-list. SVG is excluded there because it can carry script. */
const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
}

/**
 * Work out the MIME type for a local file URI.
 *
 * `expo-image-picker` gives a `mimeType` on most paths but not all — on some Android providers it
 * comes back undefined — so the extension is the fallback rather than assuming JPEG.
 */
export function guessImageMime(uri: string, provided?: string | null): string {
  const allowed = new Set(Object.values(EXT_TO_MIME))

  // Trust the picker only when it reports a type the server actually accepts. Anything else
  // (undefined, "image/*", "application/octet-stream") falls through to the extension.
  if (provided && allowed.has(provided)) return provided

  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() ?? ''
  return EXT_TO_MIME[ext] ?? 'image/jpeg'
}


function readLocalBlob(uri: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.onload = () => resolve(xhr.response as Blob)
    xhr.onerror = () => reject(new Error('Could not read the selected photo.'))
    xhr.responseType = 'blob'
    xhr.open('GET', uri)
    xhr.send()
  })
}

function putBlob(url: string, contentType: string, body: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.onload = () => resolve(xhr.status)
    xhr.onerror = () => reject(new Error('Network request failed while uploading the photo.'))
    xhr.ontimeout = () => reject(new Error('Network request timed out while uploading the photo.'))
    xhr.open('PUT', url)
    // Content-Type must match what was signed, or R2 rejects the signature.
    xhr.setRequestHeader('Content-Type', contentType)
    xhr.send(body)
  })
}

/**
 * Upload one local image and return its key plus (for public prefixes) its CDN URL.
 *
 * `fileSize` must be the real byte length: the API pins it into the signature, so a mismatch is
 * rejected by R2 rather than silently storing a truncated object.
 */
export async function uploadImage(params: {
  uri: string
  fileSize: number
  mimeType?: string | null
  prefix: UploadPrefix
  /** Required for qa-evidence, which is filed under its order. */
  orderId?: string
}): Promise<UploadResult> {
  const contentType = guessImageMime(params.uri, params.mimeType)

  // Read the local file, then PUT it. Both go through XMLHttpRequest on purpose: on Expo SDK 53+
  // the global fetch is Expo's WinterTC fetch, which cannot read file:// URIs (the read comes
  // back as an empty 404 and the PUT then carries a 14-byte body that R2 rejects with 403).
  // React Native's XHR still reads local files into a Blob and sends a Blob body natively.
  const blob = await readLocalBlob(params.uri)
  // The picker may re-encode the photo (quality < 1), so the picked asset's reported size is not
  // the size of the bytes we hold. The signature pins the exact length, so sign what we send.
  const contentLength = blob.size > 0 ? blob.size : params.fileSize

  const presigned = await apiClient.post<PresignResponse>('/uploads/presign', {
    prefix: params.prefix,
    content_type: contentType,
    content_length: contentLength,
    order_id: params.orderId,
  })

  const status = await putBlob(presigned.upload_url, presigned.content_type, blob)

  if (status < 200 || status > 299) {
    throw new Error(
      status === 403
        ? 'Upload link expired or was rejected. Try again.'
        : `Upload failed (${status}).`,
    )
  }

  return { key: presigned.key, publicUrl: presigned.public_url }
}

/** Upload a photo into the signed-in person's support chat. Returns the object key to send. */
export async function uploadSupportImage(params: {
  uri: string
  fileSize: number
  mimeType?: string | null
}): Promise<string> {
  const contentType = guessImageMime(params.uri, params.mimeType)
  const blob = await readLocalBlob(params.uri)
  const presigned = await apiClient.post<PresignResponse>('/support/images/presign', {
    content_type: contentType,
    content_length: blob.size > 0 ? blob.size : params.fileSize,
  })
  const status = await putBlob(presigned.upload_url, presigned.content_type, blob)
  if (status < 200 || status > 299) throw new Error(`Upload failed (${status}).`)
  return presigned.key
}
