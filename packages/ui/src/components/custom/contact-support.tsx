import { Card, CardContent } from '../ui/card'

/** "Need help? Email …" card for the account/profile pages of every portal. */
export function ContactSupport({ email, audience, chatHref }: { email: string; audience?: string; chatHref?: string }) {
  return (
    <Card className="shadow-card">
      <CardContent className="p-6">
        <h2 className="text-sm font-semibold text-foreground">Need help?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {audience ? `${audience}: write to ` : 'Write to '}
          <a href={`mailto:${email}`} className="font-medium text-primary hover:underline">
            {email}
          </a>{' '}
          and the AVDAN team will get back to you.
        </p>
        {chatHref ? (
          <a
            href={chatHref}
            className="mt-3 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Chat with support
          </a>
        ) : null}
      </CardContent>
    </Card>
  )
}
