'use client'

import { useRef } from 'react'
import { ImagePlus, RefreshCw, X } from 'lucide-react'

import { Button, cn } from '@avdan/ui'
import { EVIDENCE_TYPES, type useEvidencePhotos } from '../hooks/use-evidence-photos'

const STATE_LABEL = { uploading: 'Uploading…', ready: 'Ready', failed: 'Upload failed' }

export function EvidencePhotos({ evidence, disabled }: { evidence: ReturnType<typeof useEvidencePhotos>; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const { photos, add, retry, remove } = evidence

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-bold">Evidence photos</h3>
          <p className="text-xs text-muted-foreground">Optional, kept with a failure · JPEG, PNG or WebP, up to 8 MB</p>
        </div>
        <span className="tnum rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-muted-foreground">{photos.length} attached</span>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="flex min-h-[62px] w-full items-center gap-3 rounded-xl border border-dashed border-info bg-info-muted px-4 py-3 text-left font-bold text-info disabled:opacity-55"
      >
        <ImagePlus className="h-5 w-5 shrink-0" aria-hidden />
        <span>
          Attach photos
          <span className="block text-xs font-normal">Choose files or open the camera on a phone</span>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={EVIDENCE_TYPES.join(',')}
        multiple
        hidden
        aria-label="Evidence photos"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []))
          // So the same file can be chosen again.
          e.target.value = ''
        }}
      />

      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2.5">
          {photos.map((photo, i) => (
            <li key={photo.id} className={cn('w-[108px] rounded-[11px] border border-border bg-secondary p-1.5', photo.status === 'failed' && 'border-destructive')}>
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.preview} alt={`Evidence ${i + 1}: ${photo.file.name}`} className="h-20 w-full rounded-[7px] object-cover" />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => remove(photo)}
                  aria-label={`Remove evidence ${i + 1}`}
                  className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-[11px] bg-card/95 text-foreground shadow"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <p role="status" className={cn('mt-1 text-center text-xs', photo.status === 'failed' ? 'font-bold text-destructive' : 'text-muted-foreground')}>
                {STATE_LABEL[photo.status]}
              </p>
              {photo.status === 'failed' && (
                <Button variant="outline" className="mt-1 min-h-11 w-full font-bold" disabled={disabled} onClick={() => retry(photo)}>
                  <RefreshCw aria-hidden />
                  Retry
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
