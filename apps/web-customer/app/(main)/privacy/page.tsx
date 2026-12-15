import { LegalPage } from '@/modules/legal/components/legal-page'

export const metadata = {
  title: 'Privacy Policy: AVDAN',
  description: 'Privacy Policy for the AVDAN marketplace and delivery service.',
}

export default function Page() {
  return <LegalPage doc="privacy" />
}
