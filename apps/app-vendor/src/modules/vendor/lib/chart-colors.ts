/**
 * Order-group series colours from the handoff's `design-tokens.json` (`chartSeries`), one palette
 * per theme so every series keeps its contrast on both backgrounds. Keys are the API's group keys;
 * `all` is the unfiltered "All orders" series.
 */
export const CHART_SERIES_LABELS: Record<string, string> = {
  all: 'All orders',
  pending: 'Awaiting payment',
  in_progress: 'In progress',
  delivered: 'Delivered',
  release_pending: 'Payout pending',
  completed: 'Completed',
  cancelled: 'Cancelled / rejected',
  issues: 'Disputes & refunds',
}

export const CHART_SERIES_COLORS: { light: Record<string, string>; dark: Record<string, string> } = {
  light: {
    all: '#3066e9',
    pending: '#df9614',
    in_progress: '#007eac',
    delivered: '#158769',
    release_pending: '#8754c8',
    completed: '#17804a',
    cancelled: '#ce4056',
    issues: '#ba52ae',
  },
  dark: {
    all: '#7ba6ff',
    pending: '#ffc565',
    in_progress: '#4bc2ef',
    delivered: '#63dcca',
    release_pending: '#bc9aef',
    completed: '#75df95',
    cancelled: '#ff8b99',
    issues: '#f39adf',
  },
}

export function seriesColor(key: string, dark: boolean): string {
  const palette = dark ? CHART_SERIES_COLORS.dark : CHART_SERIES_COLORS.light
  return palette[key] ?? palette.all!
}
