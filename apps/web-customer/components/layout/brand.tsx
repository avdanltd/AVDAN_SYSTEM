/** The AVDAN logo (emblem with the name beneath). Sizes come from `.avdan-brand` in redesign-tokens.css. */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`avdan-brand ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/avdan-logo.png" alt="AVDAN" width={55} height={62} />
    </span>
  )
}
