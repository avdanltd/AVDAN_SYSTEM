'use client'

import { StateView } from '@avdan/ui'
import { PageWrapper } from '@/components/layout/page-wrapper'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageWrapper>
      <StateView
        art="error"
        title="Something went wrong"
        message="This page could not be shown. Try again."
        action={{ label: 'Try again', onClick: reset }}
      />
    </PageWrapper>
  )
}
