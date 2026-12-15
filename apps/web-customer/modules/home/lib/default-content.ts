import type { HomeContent } from '../types'

/** Bundled campaign content (Handoff 03, specs/campaign-content.json), used until admin supplies its own. */
export const DEFAULT_HOME_CONTENT: HomeContent = {
  slides: [
    {
      id: 'electronics',
      label: 'Featured collection',
      headline: 'Everyday tech,',
      accent: 'upgraded.',
      copy: 'Phones, headphones and smartwatches for your day.',
      button: 'Shop electronics',
      colour: '#06177c',
      art: 'electronics',
      categoryName: 'Electronics',
    },
    {
      id: 'fashion',
      label: 'Style edit',
      headline: 'The finishing',
      accent: 'touches.',
      copy: 'Find your next pair of shoes or your favourite new bag.',
      button: 'Shop fashion',
      colour: '#301004',
      art: 'fashion',
      categoryName: 'Fashion',
    },
    {
      id: 'furniture',
      label: 'At home',
      headline: 'Make room',
      accent: 'for comfort.',
      copy: 'Discover armchairs and sofas for your space.',
      button: 'Shop furniture',
      colour: '#1e2816',
      art: 'furniture',
      categoryName: 'Furniture',
    },
  ],
  strip: {
    title: 'Shop across stores. Pay once.',
    copy: 'Each store delivers separately. Track every order in one place.',
    action: 'How it works',
    href: '#how',
  },
  pair: [
    {
      id: 'pantry',
      label: 'Food & Groceries',
      title: 'Restock your kitchen',
      button: 'Shop groceries',
      colour: '#003d31',
      art: 'pantry',
      categoryName: 'Food & Groceries',
    },
    {
      id: 'study',
      label: 'Academic Materials',
      title: 'Ready for class',
      button: 'Shop study essentials',
      colour: '#923405',
      art: 'study',
      categoryName: 'Academic Materials',
    },
  ],
  seller: {
    label: 'For vendors',
    title: 'Bring your store to AVDAN',
    copy: 'Showcase your products to shoppers across Nigeria.',
    action: 'Sell on AVDAN',
  },
}

/** A banner's picture: a bundled key resolves to /banners/<key>.webp, anything else is used as given. */
export function bannerSrc(art: string): string {
  return /^(https?:)?\/\//.test(art) || art.startsWith('/') ? art : `/banners/${art}.webp`
}
