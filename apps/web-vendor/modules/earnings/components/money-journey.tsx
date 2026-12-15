import { Card, CardContent } from '@avdan/ui'

const STEPS = [
  { title: 'Payment held in escrow', body: 'A customer pays. AVDAN holds the money while you prepare and the rider delivers.' },
  { title: 'Delivered and clearing', body: 'The customer has the goods. The money waits out the review window.' },
  { title: 'Net earnings available', body: 'AVDAN’s commission is deducted and the rest is credited to your available balance.' },
  { title: 'Approved transfer to bank', body: 'You request an amount, AVDAN reviews it, and the approved amount is sent to your bank.' },
]

export function MoneyJourney() {
  return (
    <Card className="shadow-card">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-foreground">How your money moves</h2>
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="text-sm font-bold text-foreground">{s.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">
          AVDAN reviews each request and may approve part of the amount you asked for. You always see both figures below.
        </p>
      </CardContent>
    </Card>
  )
}
