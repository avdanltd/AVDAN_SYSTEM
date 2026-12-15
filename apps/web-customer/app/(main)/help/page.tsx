import type { Metadata } from 'next'

import { InfoPage } from '@/modules/info/components/info-page'

export const metadata: Metadata = {
  title: 'Help Centre | AVDAN',
  description: 'Help with shopping, payment, delivery and your AVDAN account.',
  alternates: { canonical: '/help' },
}

const FAQS = [
  {
    question: 'Can I shop from several stores?',
    answer:
      'Yes. Add products from multiple stores, enter one delivery address and make one payment. Each store receives its own order.',
  },
  {
    question: 'How much is delivery?',
    answer:
      'Each store has its own quote, worked out from your delivery address. You see the full breakdown, including any extra fee for bulky items, before you pay.',
  },
  {
    question: 'When should I give the rider my code?',
    answer:
      'Only after you have received your items. Each delivery has its own four-digit code, shown on your order.',
  },
  {
    question: 'How do I report a problem with an order?',
    answer:
      'Open My orders, choose the affected paid order and select Raise a dispute. Describe what went wrong, and our team will review it.',
  },
  {
    question: 'How do I delete my account?',
    answer:
      'Open Profile, choose Delete account and confirm. Finish any active orders first. If you cannot sign in, email us from your account address with the subject “Delete my account”.',
  },
]

export default function Page() {
  return (
    <InfoPage
      title="Help Centre"
      intro="Need help with shopping, payment or delivery? Find quick answers here, or contact our customer care team."
      faqs={FAQS}
    />
  )
}
