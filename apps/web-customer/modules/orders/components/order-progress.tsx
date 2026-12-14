import { Check } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, cn } from '@avdan/ui'
import { journey } from '../lib/order-journey'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-NG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function OrderProgress({ status, events }: { status: string; events?: { to_state: string; created_at: string }[] }) {
  const { steps, current, halted } = journey(status, events)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Progress</CardTitle>
      </CardHeader>
      <CardContent>
        {halted ? (
          <p className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">{halted}</p>
        ) : current < 0 ? (
          <p className="text-sm text-muted-foreground">
            Waiting for payment to confirm before this order starts moving.
          </p>
        ) : (
          <ol className="space-y-4">
            {steps.map((step, i) => (
              <li key={step.label} className="flex items-start gap-3">
                <span
                  className={cn(
                    'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                    step.done ? 'bg-primary text-primary-foreground' : 'bg-border',
                  )}
                >
                  {step.done && <Check className="h-3 w-3" aria-hidden />}
                </span>
                <div>
                  <p
                    className={cn(
                      'text-sm',
                      i === current ? 'font-semibold text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {step.label}
                  </p>
                  {step.at && <p className="text-xs text-muted-foreground">{formatDate(step.at)}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
