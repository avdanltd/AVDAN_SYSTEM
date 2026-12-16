import { useQuery } from '@tanstack/react-query'

import { vendorService } from '../services/vendor.service'

/** The wallet's withdrawable balance (integer kobo), shown on the Home balance card. */
export function useAvailableBalance() {
  return useQuery({
    queryKey: ['vendor-wallet', 'balance'],
    queryFn: () => vendorService.getWallet({}),
    select: (w) => w.available_kobo,
  })
}
