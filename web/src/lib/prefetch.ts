/** Remembers which image URLs have finished loading, and warms the browser cache ahead of time. */

const loaded = new Set<string>()
const pending = new Map<string, HTMLImageElement>()

export function isLoaded(url: string): boolean {
  return loaded.has(url)
}

export function markLoaded(url: string): void {
  loaded.add(url)
  pending.delete(url)
}

/**
 * Start downloading in the background. Low priority so it never slows the image on screen.
 * Given several addresses (main host, then backup), tries the next one if a download fails;
 * the image counts as loaded under its first address.
 */
export function prefetch(urls: string | string[], priority: 'high' | 'low' = 'low'): void {
  const list = typeof urls === 'string' ? [urls] : urls
  const key = list[0]
  if (!key || loaded.has(key) || pending.has(key)) return
  const img = new Image()
  img.decoding = 'async'
  img.fetchPriority = priority
  let i = 0
  img.onload = () => markLoaded(key)
  img.onerror = () => {
    i += 1
    if (i < list.length) img.src = list[i]
    else pending.delete(key)
  }
  img.src = list[0]
  pending.set(key, img)
}
