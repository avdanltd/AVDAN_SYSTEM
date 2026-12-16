'use client'

import { useState } from 'react'
import { ExternalLink, FileText } from 'lucide-react'

import { Button, ResponsiveDialog } from '@avdan/ui'

/** Evidence links are user-submitted: only web addresses are ever turned into links. */
const isSafeUrl = (url: string) => /^(https?:\/\/|\/(?!\/))/i.test(url)

function Thumb({ url, label, onOpen }: { url: string; label: string; onOpen: () => void }) {
  const [broken, setBroken] = useState(false)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-32 flex-col overflow-hidden rounded-xl border border-border bg-secondary text-left"
    >
      {broken ? (
        <span className="grid h-24 place-items-center text-muted-foreground">
          <FileText className="h-6 w-6" aria-hidden />
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-24 w-full object-cover" onError={() => setBroken(true)} />
      )}
      <span className="flex min-h-11 items-center px-2.5 text-xs font-bold text-info">{label}</span>
    </button>
  )
}

export function EvidenceList({ urls }: { urls: string[] }) {
  const [viewing, setViewing] = useState<string | null>(null)
  const safe = urls.filter(isSafeUrl)
  if (urls.length === 0) return <p className="text-sm text-muted-foreground">No attachments were submitted.</p>

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {safe.map((url, i) => (
          <Thumb key={url} url={url} label={`Attachment ${i + 1}`} onOpen={() => setViewing(url)} />
        ))}
      </div>
      {safe.length < urls.length && (
        <p className="mt-2 text-sm text-muted-foreground">
          {urls.length - safe.length} attachment(s) with an unsupported address are not shown.
        </p>
      )}
      <ResponsiveDialog
        open={viewing !== null}
        onOpenChange={(open) => !open && setViewing(null)}
        title="Evidence attachment"
        wide
        footer={
          viewing && (
            <Button asChild variant="outline" className="min-h-11 gap-2">
              <a href={viewing} target="_blank" rel="noopener noreferrer">
                Open original <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            </Button>
          )
        }
      >
        {viewing && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={viewing} alt="Submitted evidence" className="mx-auto max-h-[60dvh] w-auto max-w-full rounded-lg" />
        )}
      </ResponsiveDialog>
    </>
  )
}
