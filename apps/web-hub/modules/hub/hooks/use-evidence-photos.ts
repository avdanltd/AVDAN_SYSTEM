import { useEffect, useRef, useState } from 'react'
import { toast } from '@avdan/ui'
import { hubService } from '../services/hub.service'
import { useUploadEvidence } from './use-upload-evidence'

/** What the API accepts, and its size limit. */
export const EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 8 * 1024 * 1024

export interface EvidencePhoto {
  id: string
  file: File
  preview: string
  status: 'uploading' | 'ready' | 'failed'
  url?: string
}

/** The photos chosen for this inspection, each with its own upload, retry and removal. */
export function useEvidencePhotos(orderId: string) {
  const { mutateAsync: upload } = useUploadEvidence()
  const [photos, setPhotos] = useState<EvidencePhoto[]>([])
  // Removed while still uploading: detach them once the server has them.
  const removed = useRef(new Set<string>())
  const nextId = useRef(0)
  const previews = useRef(new Set<string>())

  useEffect(() => {
    const urls = previews.current
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const detach = (url: string) => {
    hubService.removeEvidence(orderId, url).catch(() => {
      // Still attached on the server; a failure sends the list kept here, which replaces it.
    })
  }

  const patch = (id: string, change: Partial<EvidencePhoto>) =>
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...change } : p)))

  // mutateAsync, not mutate: with several uploads running, mutate's callbacks fire only for the last.
  const send = (id: string, file: File) => {
    upload({ orderId, file })
      .then(({ url }) => {
        if (removed.current.has(id)) detach(url)
        else patch(id, { status: 'ready', url })
      })
      .catch(() => patch(id, { status: 'failed' }))
  }

  const add = (files: File[]) => {
    for (const file of files) {
      if (!EVIDENCE_TYPES.includes(file.type)) {
        toast.error(`${file.name}: choose a JPEG, PNG or WebP image.`)
        continue
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name}: photos must be 8 MB or smaller.`)
        continue
      }
      nextId.current += 1
      const id = `photo-${nextId.current}`
      const preview = URL.createObjectURL(file)
      previews.current.add(preview)
      setPhotos((prev) => [...prev, { id, file, preview, status: 'uploading' }])
      send(id, file)
    }
  }

  const retry = (photo: EvidencePhoto) => {
    patch(photo.id, { status: 'uploading' })
    send(photo.id, photo.file)
  }

  const remove = (photo: EvidencePhoto) => {
    if (photo.url) detach(photo.url)
    else removed.current.add(photo.id)
    URL.revokeObjectURL(photo.preview)
    previews.current.delete(photo.preview)
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
  }

  return {
    photos,
    add,
    retry,
    remove,
    urls: photos.flatMap((p) => (p.url ? [p.url] : [])),
    /** A decision waits for every chosen photo to be uploaded, or removed. */
    blocked: photos.some((p) => p.status !== 'ready'),
  }
}
