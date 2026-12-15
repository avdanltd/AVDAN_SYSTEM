import { Suspense } from 'react'

import { ProfilePage } from '@/modules/profile/components/profile-page'

export default function Page() {
  // The page reads ?section= (deep links from Earnings and the daily check), which needs a boundary.
  return (
    <Suspense fallback={null}>
      <ProfilePage />
    </Suspense>
  )
}
