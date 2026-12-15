'use client'

import { useState } from 'react'
import { Eye, Store } from 'lucide-react'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
} from '@avdan/ui'
import { formatVendorLocation } from '@avdan/types'

import { ResponsiveDialog } from '@/components/ui-vendor'

import { useVendorProfile } from '../hooks/use-profile'

/** How the store appears to customers, from the saved profile (not unsaved edits). */
export function StorePreview() {
  const [open, setOpen] = useState(false)
  const { data: vendor } = useVendorProfile()
  const place = formatVendorLocation(vendor?.city, vendor?.state)

  return (
    <>
      <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen(true)} disabled={!vendor}>
        <Eye className="mr-2 h-4 w-4" aria-hidden />
        Store preview
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title="Store preview"
        description="This is how customers see your store. It shows what is saved."
        footer={<Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen(false)}>Close</Button>}
      >
          <div className="flex items-start gap-4 rounded-xl border border-border p-4">
            <Avatar className="h-16 w-16 shrink-0 border border-border">
              {vendor?.logo_url && <AvatarImage src={vendor.logo_url} alt="" />}
              <AvatarFallback className="bg-primary/10 text-primary">
                {vendor?.name ? vendor.name.slice(0, 2).toUpperCase() : <Store className="h-6 w-6" aria-hidden />}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-lg font-bold text-foreground">{vendor?.name}</p>
              <p className="text-sm text-muted-foreground">{place ?? 'Location not set yet'}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">
                {vendor?.description || 'No description yet. Add one in Business so customers know what you sell.'}
              </p>
            </div>
          </div>
      </ResponsiveDialog>
    </>
  )
}
