/** The image list written by scripts/prepare_images.py. Contains no AIDA numbers, names or labels. */

export interface ManifestImage {
  key: string
  full: string
  preview: string
  thumb: string
  width: number
  height: number
  bytes: number
}

export interface ManifestSample {
  code: string
  images: ManifestImage[]
}

export interface Manifest {
  dataset: string
  version: string
  sampleCount: number
  imageCount: number
  samples: ManifestSample[]
}

/** Where images live. Empty = the dev server's /images (local data/web). Phase 6 points this at Google Drive. */
export const IMAGE_BASE = (import.meta.env.VITE_IMAGE_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '/images'

export function imageUrl(path: string): string {
  return `${IMAGE_BASE}/${path}`
}

function isManifest(v: unknown): v is Manifest {
  const m = v as Manifest
  return !!m && Array.isArray(m.samples) && m.samples.every((s) => typeof s.code === 'string' && Array.isArray(s.images))
}

export async function loadManifest(signal?: AbortSignal): Promise<Manifest> {
  const res = await fetch(imageUrl('manifest.json'), { signal, cache: 'no-cache' })
  if (!res.ok) throw new Error(`The image list could not be loaded (${res.status}).`)
  const data: unknown = await res.json()
  if (!isManifest(data)) throw new Error('The image list is not in the expected format.')
  return data
}
