/**
 * Customer-app design tokens (handoff "Review 03", mobile values).
 *
 * These live beside, not inside, `theme/tokens.ts`: the rider and vendor apps still read the
 * original palette through `useTheme()`, and must not shift colour when the customer app
 * is redesigned. Customer screens read this set through `useDesign()`.
 */
export type DesignMode = 'light' | 'dark'

export interface DesignPalette {
  bg: string
  ink: string
  logo: string
  muted: string
  line: string
  soft: string
  faint: string
  primary: string
  blue: string
  gold: string
  focus: string
  green: string
  greenbg: string
  red: string
  redbg: string
  warn: string
  warnbg: string
  purple: string
  purplebg: string
}

export const designThemes: Record<DesignMode, DesignPalette> = {
  light: {
    bg: '#ffffff', ink: '#101b33', logo: '#102c70', muted: '#56647b', line: '#dfe5ef',
    soft: '#f5f7fb', faint: '#edf3ff', primary: '#104fda', blue: '#114cc8', gold: '#ffb52e',
    focus: '#3678fa', green: '#08714e', greenbg: '#e4f7ed', red: '#b52838', redbg: '#feedef',
    warn: '#865008', warnbg: '#fff1d4', purple: '#70449d', purplebg: '#f3edff',
  },
  dark: {
    bg: '#0d1525', ink: '#f2f6ff', logo: '#f4f7ff', muted: '#b0bdd2', line: '#2a3a54',
    soft: '#172338', faint: '#192f52', primary: '#245ddd', blue: '#96bdff', gold: '#ffb52e',
    focus: '#a1c4ff', green: '#85ebbe', greenbg: '#103c32', red: '#ffabb2', redbg: '#472832',
    warn: '#ffda88', warnbg: '#442f18', purple: '#d4b4ff', purplebg: '#372957',
  },
}

export const designFont = {
  regular: 'DMSans-Regular',
  bold: 'DMSans-Bold',
  naira: 'Naira400',
  nairaBold: 'Naira700',
} as const

export const designType = {
  largeTitle: 28, hero: 26, section: 21, inlineTitle: 17, body: 15, chip: 13, caption: 12,
} as const

export const designLayout = {
  edge: 18, columnGap: 12, rowGap: 15, cardInset: 11, fieldMin: 48, sheetRadius: 26,
  cardRadius: 17, heroRadius: 20, controlRadius: 14, iosTouch: 44, androidTouch: 48,
  iosAction: 51, androidAction: 52,
} as const

/** Motion constants from the handoff (milliseconds, spring for sheets). */
export const designMotion = {
  sheet: { mass: 1, stiffness: 320, damping: 32 },
  scrim: 220, pop: 280, toast: 240, toastDwell: 3600, tab: 200, shimmer: 1450,
} as const

export type DesignTone = 'ok' | 'info' | 'warn' | 'danger' | 'other'

export function toneColors(t: DesignPalette, tone: DesignTone): { bg: string; fg: string } {
  switch (tone) {
    case 'ok': return { bg: t.greenbg, fg: t.green }
    case 'info': return { bg: t.faint, fg: t.blue }
    case 'warn': return { bg: t.warnbg, fg: t.warn }
    case 'danger': return { bg: t.redbg, fg: t.red }
    case 'other': return { bg: t.purplebg, fg: t.purple }
  }
}
