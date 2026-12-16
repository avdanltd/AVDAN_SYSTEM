/** Static image imports are a string or `{ src }` depending on the bundler. */
export function assetUrl(asset: string | { src: string }): string {
  return typeof asset === 'string' ? asset : asset.src
}
