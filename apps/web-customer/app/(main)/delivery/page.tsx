import type { Metadata } from 'next'

import { InfoPage } from '@/modules/info/components/info-page'

export const metadata: Metadata = {
  title: 'Delivery information | AVDAN',
  description: 'How AVDAN delivery fees, delivery codes and tracking work.',
  alternates: { canonical: '/delivery' },
}

const FAQS = [
  {
    question: 'How is the delivery fee worked out?',
    answer:
      'Your delivery address determines the fee for each store. You will see the full breakdown at checkout before you pay, including any extra fee on bulky items.',
  },
  {
    question: 'What is the delivery code?',
    answer:
      'A four-digit code on your order. Share it with the rider only once you have received that order. It confirms the handover and releases payment to the store.',
  },
  {
    question: 'Can I follow my delivery?',
    answer:
      'Yes. Open your order and choose Track order to see the rider on the map once your order is out for delivery.',
  },
  {
    question: 'What if my order is late, damaged or wrong?',
    answer:
      'Open the order and select Raise a dispute, or contact customer care with your order number. Your payment is held in escrow until the order is delivered.',
  },
]

export default function Page() {
  return (
    <InfoPage
      title="Delivery information"
      intro="Your address determines the delivery fee for each store. You will see the full breakdown before paying. Only share your four-digit delivery code once you have received your order."
      faqs={FAQS}
    />
  )
}
