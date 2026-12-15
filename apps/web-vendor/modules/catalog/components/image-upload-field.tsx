'use client'

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, RefreshCw, Star, X } from 'lucide-react'
import { Button, Progress, cn, toast } from '@avdan/ui'
import { uploadsService } from '../services/uploads.service'

const MAX_IMAGES = 3
// Mirrors ALLOWED_CONTENT_TYPES in services/storage/service.py, minus HEIC — browsers don't
// render it, so it is left off the web accept list even though the backend still allows it
// for mobile uploads.
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_FILE_BYTES = 8 * 1024 * 1024 // matches settings.max_upload_bytes

interface Props {
  value: string[]
  onChange: (urls: string[]) => void
  /** Tells the editor an upload is running so it can hold the Save button until it finishes. */
  onBusyChange?: (busy: boolean) => void
}

interface FailedUpload {
  file: File
  replaceUrl?: string
  message: string
}

interface InFlightUpload {
  id: string
  name: string
  progress: number
}

/**
 * Product images for web-vendor. Same presign-then-direct-PUT-to-R2 flow as the mobile picker
 * (packages/mobile/src/lib/uploads.ts) so bytes never pass through our own API. The first URL is
 * the main image customers see first in listings; any other can be promoted to that slot.
 *
 * Capped at 3 on web (mobile stays at 5 — see image-picker-field.tsx) since the vendor dashboard
 * is desktop-first bulk data entry, not a single hero shot per product.
 */
export function ImageUploadField({ value, onChange, onBusyChange }: Props) {
  const [uploads, setUploads] = useState<InFlightUpload[]>([])
  const [failed, setFailed] = useState<FailedUpload | null>(null)
  useEffect(() => {
    onBusyChange?.(uploads.length > 0)
  }, [uploads.length, onBusyChange])
  const inputRef = useRef<HTMLInputElement>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)
  // Which existing image the next picked file should replace.
  const replacingRef = useRef<string | null>(null)
  // Uploads finish at different times; always merge into the newest list, not the one captured
  // when the upload started.
  const valueRef = useRef(value)
  valueRef.current = value
  const slotsUsed = value.length + uploads.length
  const atCap = slotsUsed >= MAX_IMAGES

  const uploadOne = (file: File, replaceUrl?: string) => {
    setFailed(null)
    const id = `${file.name}-${crypto.randomUUID()}`
    setUploads((prev) => [...prev, { id, name: file.name, progress: 0 }])

    void (async () => {
      try {
        const presigned = await uploadsService.presign({
          prefix: 'products',
          content_type: file.type,
          content_length: file.size,
        })

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest()
          xhr.open('PUT', presigned.upload_url)
          xhr.setRequestHeader('Content-Type', presigned.content_type)
          xhr.upload.onprogress = (e) => {
            if (!e.lengthComputable) return
            const pct = Math.round((e.loaded / e.total) * 100)
            setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, progress: pct } : u)))
          }
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve()
            else reject(new Error(xhr.status === 403 ? 'Upload link expired. Try again.' : `Upload failed (${xhr.status}).`))
          }
          xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
          xhr.send(file)
        })

        if (!presigned.public_url) {
          throw new Error('Upload succeeded but no image URL was returned.')
        }

        const publicUrl = presigned.public_url
        const current = valueRef.current
        onChange(
          replaceUrl && current.includes(replaceUrl)
            ? current.map((u) => (u === replaceUrl ? publicUrl : u))
            : [...current, publicUrl],
        )
      } catch (e) {
        setFailed({ file, replaceUrl, message: e instanceof Error ? e.message : 'Failed to upload image' })
      } finally {
        setUploads((prev) => prev.filter((u) => u.id !== id))
      }
    })()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (e.target) e.target.value = '' // allow re-selecting the same file later

    if (files.length === 0) return

    const remaining = MAX_IMAGES - slotsUsed
    if (remaining <= 0) {
      toast.info(`Up to ${MAX_IMAGES} images`, { description: 'Remove one before adding another.' })
      return
    }

    const accepted: File[] = []
    for (const file of files) {
      if (!ALLOWED_TYPES.has(file.type)) {
        toast.error(`"${file.name}" is not a JPEG, PNG, or WebP image`)
        continue
      }
      if (file.size > MAX_FILE_BYTES) {
        toast.error(`"${file.name}" is larger than 8 MB`)
        continue
      }
      accepted.push(file)
    }

    const toUpload = accepted.slice(0, remaining)
    if (accepted.length > toUpload.length) {
      toast.info(`Only ${remaining} image slot${remaining === 1 ? '' : 's'} left`, {
        description: `The first ${toUpload.length} were queued; the rest were skipped.`,
      })
    }

    toUpload.forEach((f) => uploadOne(f))
  }

  const handleReplaceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    const target = replacingRef.current
    replacingRef.current = null
    if (!file || !target) return
    if (!ALLOWED_TYPES.has(file.type)) {
      toast.error(`"${file.name}" is not a JPEG, PNG, or WebP image`)
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error(`"${file.name}" is larger than 8 MB`)
      return
    }
    uploadOne(file, target)
  }

  const startReplace = (url: string) => {
    replacingRef.current = url
    replaceInputRef.current?.click()
  }

  const remove = (url: string) => {
    // The object is left in the bucket on purpose — deleting here would orphan the image if the
    // form is then cancelled, and an unreferenced object is cheap to leave behind.
    onChange(value.filter((u) => u !== url))
  }

  const makePrimary = (url: string) => {
    onChange([url, ...value.filter((u) => u !== url)])
  }

  return (
    <div className="space-y-2">
      {(value.length > 0 || uploads.length > 0) && (
        <div className="flex flex-wrap gap-3">
          {value.map((url, i) => (
            <div key={url} className="w-32 shrink-0 overflow-hidden rounded-xl border border-border bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Product photo ${i + 1}`} className="aspect-square w-full object-cover" />
              <div className="flex items-center justify-between border-t border-border">
                {i === 0 ? (
                  <span className="flex min-h-11 flex-1 items-center justify-center gap-1 text-xs font-semibold text-primary">
                    <Star className="h-3 w-3 fill-current" aria-hidden />
                    Main
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makePrimary(url)}
                    aria-label={`Make photo ${i + 1} the main photo`}
                    className="flex min-h-11 flex-1 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    <Star className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startReplace(url)}
                  aria-label={`Replace photo ${i + 1}`}
                  className="flex min-h-11 flex-1 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(url)}
                  aria-label={`Remove photo ${i + 1}`}
                  className="flex min-h-11 flex-1 items-center justify-center text-destructive"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {uploads.map((u) => (
            <div
              key={u.id}
              className="flex h-32 w-32 shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary/40 p-2"
            >
              <ImagePlus className="h-4 w-4 animate-pulse text-muted-foreground" />
              <Progress value={u.progress} className="h-1.5 w-full" />
            </div>
          ))}
        </div>
      )}

      {failed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm">
          <span>
            <b>{failed.file.name}</b> did not upload. {failed.message}
          </span>
          <span className="flex gap-1">
            <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => uploadOne(failed.file, failed.replaceUrl)}>
              Retry
            </Button>
            <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setFailed(null)}>
              Dismiss
            </Button>
          </span>
        </div>
      )}

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={handleReplaceChange}
      />

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        id="product-image-upload"
        onChange={handleFileChange}
        disabled={atCap}
      />

      <label htmlFor="product-image-upload">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={atCap}
          className={cn('min-h-11 gap-2', atCap ? 'cursor-not-allowed' : 'cursor-pointer')}
          asChild
        >
          <span>
            <ImagePlus className="h-4 w-4" />
            {value.length ? 'Add another image' : 'Add product images'}
          </span>
        </Button>
      </label>

      <p className="text-xs text-muted-foreground">
        {slotsUsed
          ? `${slotsUsed} of ${MAX_IMAGES}. The star sets the main photo customers see first; the arrows swap a photo.`
          : `Up to ${MAX_IMAGES} images. JPEG, PNG or WebP, max 8 MB each.`}
      </p>
    </div>
  )
}
