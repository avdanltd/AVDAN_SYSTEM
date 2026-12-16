'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, XCircle, Upload, X, ImageIcon } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Textarea,
  OrderStatusBadge,
  ConfirmDialog,
  Skeleton,
  Separator,
  cn,
} from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { formatKobo, formatDate } from '@/lib/format'
import { useHubOrder } from '../hooks/use-hub-order'
import { useQaPass } from '../hooks/use-qa-pass'
import { useQaFail } from '../hooks/use-qa-fail'
import { useUploadEvidence } from '../hooks/use-upload-evidence'
import { hubService } from '../services/hub.service'

interface QaPageProps {
  orderId: string
}

export function QaPage({ orderId }: QaPageProps) {
  const router = useRouter()
  const { data: order, isLoading, error } = useHubOrder(orderId)
  const { mutate: qaPass, isPending: isPassing } = useQaPass()
  const { mutate: qaFail, isPending: isFailing } = useQaFail()
  const { mutateAsync: uploadEvidence } = useUploadEvidence()

  const [notes, setNotes] = useState('')
  // One entry per chosen photo; `url` stays null until its own upload has finished.
  const [photos, setPhotos] = useState<{ preview: string; url: string | null }[]>([])

  const [passDialogOpen, setPassDialogOpen] = useState(false)
  const [failDialogOpen, setFailDialogOpen] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  // Previews removed while still uploading: detach them once the server has them.
  const removedRef = useRef(new Set<string>())

  const isUploading = photos.some((p) => p.url === null)
  const isBusy = isPassing || isFailing || isUploading

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (files.length === 0) return

    for (const file of files) {
      const preview = URL.createObjectURL(file)
      setPhotos((prev) => [...prev, { preview, url: null }])

      // mutateAsync, not mutate: with several uploads running, mutate's callbacks fire only for the last.
      uploadEvidence({ orderId, file })
        .then((data) => {
          if (removedRef.current.has(preview)) return detach(data.url)
          setPhotos((prev) => prev.map((p) => (p.preview === preview ? { ...p, url: data.url } : p)))
        })
        .catch(() => {
          // The hook has already shown the error; drop the preview of the photo that did not upload.
          setPhotos((prev) => prev.filter((p) => p.preview !== preview))
          URL.revokeObjectURL(preview)
        })
    }

    // Reset input so same file can be re-selected if needed
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const detach = (url: string) => {
    hubService.removeEvidence(orderId, url).catch(() => {
      // Still attached on the server; a FAIL sends the list of photos kept here, which drops it.
    })
  }

  const removeEvidence = (preview: string) => {
    const url = photos.find((p) => p.preview === preview)?.url
    if (url) detach(url)
    else removedRef.current.add(preview)
    URL.revokeObjectURL(preview)
    setPhotos((prev) => prev.filter((p) => p.preview !== preview))
  }

  const handleConfirmPass = () => {
    qaPass(
      { orderId, notes },
      {
        onSuccess: () => {
          setPassDialogOpen(false)
          router.push(ROUTES.orders)
        },
      },
    )
  }

  const handleConfirmFail = () => {
    qaFail(
      { orderId, notes, evidence_urls: photos.flatMap((p) => (p.url ? [p.url] : [])) },
      {
        onSuccess: () => {
          setFailDialogOpen(false)
          router.push(ROUTES.orders)
        },
      },
    )
  }

  const canFail = notes.trim().length > 0

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm text-destructive">
          Failed to load order. Please go back and try again.
        </p>
        <Link href={ROUTES.orders} className="mt-3 inline-block">
          <Button variant="outline" size="sm">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Orders
          </Button>
        </Link>
      </div>
    )
  }

  const shortId = order.id.slice(0, 8).toUpperCase()
  // PASS and FAIL exist only while the order is being inspected (the API refuses otherwise).
  const inQa = order.status === 'QA_IN_PROGRESS'

  return (
    <div className=" max-w-2xl space-y-6">
      {/* Back + Header */}
      <div>
        <Link href={ROUTES.orders}>
          <Button variant="ghost" size="sm" className="-ml-2 mb-3 h-9">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Queue
          </Button>
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-xl font-bold text-foreground">Order #{shortId}</h1>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {order.vendor_name && `From ${order.vendor_name} · `}
          Created {formatDate(order.created_at)}
        </p>
      </div>

      {/* Items checklist */}
      <Card className="shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-base">Items to Check</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {order.items && order.items.length > 0 ? (
            <div className="divide-y divide-border">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-foreground">
                      {item.quantity}×
                    </span>
                    <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {formatKobo(item.price_kobo)} each
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No item details available.</p>
          )}
          <Separator className="my-3" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">Total</span>
            <span className="text-base font-bold text-foreground">
              {formatKobo(order.total_kobo)}
            </span>
          </div>
        </CardContent>
      </Card>

      {!inQa && (
        <Card className="shadow-card">
          <CardContent className="space-y-3 p-6">
            <p className="text-sm text-muted-foreground">
              This order is not awaiting inspection, so there is nothing to pass or fail.
            </p>
            <Link href={ROUTES.order(order.id)} className="inline-block">
              <Button variant="outline" size="sm">View order</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {inQa && (
        <>
        {/* QA notes + evidence */}
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-base">QA Inspection</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground" htmlFor="qa-notes">
                Notes
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  (required for FAIL)
                </span>
              </label>
              <Textarea
                id="qa-notes"
                placeholder="Describe what you observed during inspection…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[100px] resize-none text-sm"
                disabled={isBusy}
              />
            </div>

            {/* Evidence upload */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                Evidence Photos
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  (for failures — upload photos of defects)
                </span>
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                id="evidence-upload"
                onChange={handleFileChange}
                disabled={isBusy}
              />

              <label htmlFor="evidence-upload">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 cursor-pointer gap-2"
                  asChild
                >
                  <span>
                    <Upload className="h-4 w-4" />
                    {isUploading ? 'Uploading…' : 'Upload Photos'}
                  </span>
                </Button>
              </label>

              {/* Previews */}
              {photos.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {photos.map(({ preview: src }, i) => (
                    <div key={src} className="group relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Evidence ${i + 1}`}
                        className="h-20 w-20 rounded-lg border border-border object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeEvidence(src)}
                        className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-white"
                        aria-label="Remove photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {isUploading && (
                    <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-border">
                      <ImageIcon className="h-6 w-6 animate-pulse text-muted-foreground" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-4">
          <Button
            size="lg"
            className={cn(
              'h-14 gap-2 text-base font-semibold',
              'bg-success text-success-foreground hover:bg-success/90',
            )}
            onClick={() => setPassDialogOpen(true)}
            disabled={isBusy}
          >
            <CheckCircle2 className="h-5 w-5" />
            PASS
          </Button>

          <Button
            size="lg"
            variant="destructive"
            className="h-14 gap-2 text-base font-semibold"
            onClick={() => setFailDialogOpen(true)}
            disabled={isBusy || !canFail}
            title={!canFail ? 'Add notes before marking as failed' : undefined}
          >
            <XCircle className="h-5 w-5" />
            FAIL
          </Button>

          {!canFail && (
            <p className="col-span-2 -mt-2 text-center text-xs text-muted-foreground">
              Enter inspection notes before recording a failure.
            </p>
          )}
        </div>
        </>
      )}

      {/* Confirm pass dialog */}
      <ConfirmDialog
        open={passDialogOpen}
        onOpenChange={setPassDialogOpen}
        title="Confirm QA Pass"
        description="The parcel will wait at the hub for the rider to collect it for delivery. Continue?"
        confirmLabel="Confirm Pass"
        loading={isPassing}
        onConfirm={handleConfirmPass}
      />

      {/* Confirm fail dialog */}
      <ConfirmDialog
        open={failDialogOpen}
        onOpenChange={setFailDialogOpen}
        title="Confirm QA Failure"
        description="The vendor will be notified. Keep the parcel aside until you send it back. Continue?"
        confirmLabel="Confirm Failure"
        destructive
        loading={isFailing}
        onConfirm={handleConfirmFail}
      />
    </div>
  )
}
