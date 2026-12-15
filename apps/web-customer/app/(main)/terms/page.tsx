import { LegalPage } from '@/modules/legal/components/legal-page'

export const metadata = {
  title: 'Terms of Service: AVDAN',
  description: 'Terms of Service for the AVDAN marketplace and delivery service.',
}

export default function Page() {
  return <LegalPage doc="terms" />
}
