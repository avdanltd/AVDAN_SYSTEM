import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@avdan/mobile'

/**
 * Home campaign content. Mirrors web-customer: the admin-managed feed (`GET /home/content`, not
 * built server-side yet) when it exists, else the bundled defaults below. Parts the API leaves
 * out fall back individually. `art` is a bundled banner key or a full image URL.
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
  button?: string
  colour: string
  art: string
}
export interface StripBanner {
  title: string
  copy: string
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

export const DEFAULT_HOME_CONTENT: HomeContent = {
  slides: [
    { id: 'electronics', label: 'Featured collection', headline: 'Everyday tech,', accent: 'upgraded.', copy: 'Find your next device.', button: 'Shop electronics', colour: '#051378', art: 'electronics', categoryName: 'Electronics' },
    { id: 'fashion', label: 'The style edit', headline: 'The finishing', accent: 'touches.', copy: 'Shoes, bags and more.', button: 'Shop fashion', colour: '#301004', art: 'fashion', categoryName: 'Fashion' },
    { id: 'furniture', label: 'At home', headline: 'Make room', accent: 'for comfort.', copy: 'Furniture for your space.', button: 'Shop furniture', colour: '#1e2816', art: 'furniture', categoryName: 'Furniture' },
  ],
  strip: { title: 'Shop across stores. Pay once.', copy: 'Track each delivery separately.' },
  pair: [
    { id: 'pantry', label: 'Food & Groceries', title: 'Restock your kitchen', colour: '#024636', art: 'pantry', categoryName: 'Food & Groceries' },
    { id: 'study', label: 'Academic Materials', title: 'Ready for class', colour: '#903309', art: 'study', categoryName: 'Academic Materials' },
  ],
  seller: { label: 'For vendors', title: 'Bring your store to AVDAN', copy: 'Showcase your products to shoppers across Nigeria.', action: 'Sell on AVDAN' },
}

export function useHomeContent(): HomeContent {
  const { data } = useQuery({
    queryKey: ['home-content'],
    queryFn: () => apiClient.get<Partial<HomeContent>>('/home/content'),
    retry: false,
    staleTime: 5 * 60_000,
  })
  if (!data) return DEFAULT_HOME_CONTENT
  return {
    slides: (data.slides ?? DEFAULT_HOME_CONTENT.slides).slice(0, 6),
    strip: data.strip === undefined ? DEFAULT_HOME_CONTENT.strip : data.strip,
    pair: data.pair ?? DEFAULT_HOME_CONTENT.pair,
    seller: data.seller === undefined ? DEFAULT_HOME_CONTENT.seller : data.seller,
  }
}

/** Bundled banner and category pictures. Remote URLs pass through. */
export const BANNER_ART = {
  electronics: require('../../../../assets/design/banners/electronics.webp'),
  fashion: require('../../../../assets/design/banners/fashion.webp'),
  furniture: require('../../../../assets/design/banners/furniture.webp'),
  pantry: require('../../../../assets/design/banners/pantry.webp'),
  study: require('../../../../assets/design/banners/study.webp'),
  sell: require('../../../../assets/design/banners/sell.webp'),
} as const

export const CATEGORY_ART: Record<string, number> = {
  academic: require('../../../../assets/design/categories/academic.webp'),
  appliances: require('../../../../assets/design/categories/appliances.webp'),
  beauty: require('../../../../assets/design/categories/beauty.webp'),
  electronics: require('../../../../assets/design/categories/electronics.webp'),
  fashion: require('../../../../assets/design/categories/fashion.webp'),
  furniture: require('../../../../assets/design/categories/furniture.webp'),
  groceries: require('../../../../assets/design/categories/groceries.webp'),
  office: require('../../../../assets/design/categories/office.webp'),
}

const CATEGORY_TONE: Record<string, string> = {
  academic: '#eaeaff',
  appliances: '#e9eff5',
  beauty: '#fce7ed',
  electronics: '#e9f0fc',
  fashion: '#f9ecdf',
  furniture: '#eeeedf',
  groceries: '#e8f3df',
  office: '#fff2d9',
}

function categoryKey(name: string): keyof typeof CATEGORY_ART | undefined {
  const n = name.toLowerCase()
  if (n.includes('academic') || n.includes('book') || n.includes('study')) return 'academic'
  if (n.includes('appliance')) return 'appliances'
  if (n.includes('beauty') || n.includes('cosmetic')) return 'beauty'
  if (n.includes('electronic')) return 'electronics'
  if (n.includes('fashion') || n.includes('cloth')) return 'fashion'
  if (n.includes('furniture')) return 'furniture'
  if (n.includes('food') || n.includes('grocer')) return 'groceries'
  if (n.includes('office') || n.includes('stationer')) return 'office'
  return undefined
}

/** Picks the bundled picture and its tile tint for a server category by name; undefined means use the icon fallback. */
export function categoryArtFor(name: string): number | undefined {
  const k = categoryKey(name)
  return k ? CATEGORY_ART[k] : undefined
}

export function categoryToneFor(name: string): string | undefined {
  const k = categoryKey(name)
  return k ? CATEGORY_TONE[k] : undefined
}
