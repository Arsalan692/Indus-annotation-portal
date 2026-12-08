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

/** Start downloading in the background. Low priority so it never slows the image on screen. */
export function prefetch(url: string, priority: 'high' | 'low' = 'low'): void {
  if (loaded.has(url) || pending.has(url)) return
  const img = new Image()
  img.decoding = 'async'
  img.fetchPriority = priority
  img.onload = () => markLoaded(url)
  img.onerror = () => pending.delete(url)
  img.src = url
  pending.set(url, img)
}
