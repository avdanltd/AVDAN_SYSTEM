/**
 * Shape of the home page's campaign content. It is what the admin panel will manage; until that
 * endpoint exists the storefront uses the bundled defaults in lib/default-content.ts.
 * `art` is either a bundled banner key (e.g. "electronics") or a full image URL.
 * A link is either an explicit `href` or the name of one of our categories.
 */
export interface Linkable {
  href?: string
  categoryName?: string
}

export interface HeroSlide extends Linkable {
  id: string
  label: string
  headline: string
  accent: string
  copy: string
  /** Optional: a slide can be a picture with words and no button. */
  button?: string
  colour: string
  art: string
}

export interface StripBanner {
  title: string
  copy: string
  action?: string
  href?: string
}

export interface PromoBanner extends Linkable {
  id: string
  label: string
  title: string
  button?: string
  colour: string
  art: string
}

export interface SellerBanner {
  label: string
  title: string
  copy: string
  action: string
}

export interface HomeContent {
  slides: HeroSlide[]
  strip: StripBanner | null
  pair: PromoBanner[]
  seller: SellerBanner | null
}
