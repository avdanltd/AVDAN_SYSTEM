/** AVDAN emblem beside live DM Sans lettering. Sizes come from `.avdan-brand` in redesign-tokens.css. */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`avdan-brand ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/avdan-icon.webp" alt="" width={44} height={44} />
      AVDAN
    </span>
  )
}
