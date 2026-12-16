'use client'

import { PageBody, StateView } from '@avdan/ui'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageBody>
      <StateView art="error" title="Something went wrong" message="This page could not be shown. Try again." action={{ label: 'Try again', onClick: reset }} />
    </PageBody>
  )
}
