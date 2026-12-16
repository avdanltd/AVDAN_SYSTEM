import logo from '../../assets/avdan-logo.webp'
import { assetUrl } from './asset-url'

/**
 * The AVDAN logo: the original stacked mark (emblem with the wordmark beneath), the exact supplied
 * file, never redrawn. On dark backgrounds it sits on its white backing plate (see .avdan-brand).
 */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`avdan-brand ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={assetUrl(logo)} alt="AVDAN" width={55} height={62} />
    </span>
  )
}
