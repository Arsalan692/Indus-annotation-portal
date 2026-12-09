/** The image list written by scripts/prepare_images.py. Contains no AIDA numbers, names or labels. */

export type ImageKind = 'full' | 'preview' | 'thumb'

export interface ManifestImage {
  key: string
  full: string
  preview: string
  thumb: string
  width: number
  height: number
  bytes: number
  /** Google Drive file ids, added by scripts/drive_index.py once the images are on Drive. */
  drive?: Partial<Record<ImageKind, string>>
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

/** Local copies: the dev server's /images (data/web), or another host. */
export const IMAGE_BASE = (import.meta.env.VITE_IMAGE_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '/images'
/** The image list. Defaults to the local copy; set VITE_MANIFEST_URL=/manifest.json for the one with Drive ids. */
const MANIFEST_URL = (import.meta.env.VITE_MANIFEST_URL as string | undefined) || `${IMAGE_BASE}/manifest.json`
const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_API_KEY as string | undefined

/**
 * Where the browser loads an image from: Google Drive (through the Drive API, which returns the
 * file's exact bytes) when the image has a Drive id and a key is configured, otherwise the local copy.
 */
export function imageSrc(im: ManifestImage, kind: ImageKind): string {
  const id = im.drive?.[kind]
  if (id && GOOGLE_KEY) return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${encodeURIComponent(GOOGLE_KEY)}`
  return `${IMAGE_BASE}/${im[kind]}`
}

function isManifest(v: unknown): v is Manifest {
  const m = v as Manifest
  return !!m && Array.isArray(m.samples) && m.samples.every((s) => typeof s.code === 'string' && Array.isArray(s.images))
}

export async function loadManifest(signal?: AbortSignal): Promise<Manifest> {
  const res = await fetch(MANIFEST_URL, { signal, cache: 'no-cache' })
  if (!res.ok) throw new Error(`The image list could not be loaded (${res.status}).`)
  const data: unknown = await res.json()
  if (!isManifest(data)) throw new Error('The image list is not in the expected format.')
  return data
}
