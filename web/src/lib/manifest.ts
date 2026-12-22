/** The image list written by scripts/prepare_images.py. Contains no AIDA numbers, names or labels. */

import { checkDriveIds, describeDriveReport, driveReportOk } from './driveCheck'
import { unpackList, type PackedList } from './sampleList'

export type ImageKind = 'full' | 'preview' | 'thumb'

export interface ManifestImage {
  key: string
  full: string
  preview: string
  thumb: string
  width: number
  height: number
  /** Only in the full list. */
  bytes?: number
  /** Google Drive file ids (scripts/drive_index.py). Only in the full list; see backupSource. */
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

const GOOGLE_KEY = (import.meta.env.VITE_GOOGLE_API_KEY as string | undefined) || undefined
const HOST_BASE = (import.meta.env.VITE_IMAGE_BASE_URL as string | undefined)?.replace(/\/+$/, '') || ''

/**
 * Image hosts, in the order tried:
 *  1. the main image host (VITE_IMAGE_BASE_URL, Cloudflare Pages), and
 *  2. Google Drive (VITE_GOOGLE_API_KEY), the backup, tried when the main host fails.
 * Both hold byte-identical copies (checked by scripts/verify_image_host.py and scripts/drive_index.py).
 * The deployed portal always has both: the build refuses to run otherwise. With neither set
 * (offline development on Arsalan's laptop only) images come from the dev server's /images.
 */
export const DRIVE_MODE = !!GOOGLE_KEY
export const HOSTED = !!HOST_BASE || DRIVE_MODE

/** Local copies for offline development: the dev server's /images (data/web). */
export const IMAGE_BASE = HOST_BASE || '/images'
/** The image list: the one with Drive ids when hosted, otherwise the local copy. */
const MANIFEST_URL =
  (import.meta.env.VITE_MANIFEST_URL as string | undefined) || (HOSTED ? '/manifest.json' : `${IMAGE_BASE}/manifest.json`)

function driveUrl(id: string): string {
  return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${encodeURIComponent(GOOGLE_KEY!)}`
}

/**
 * The addresses known up front, best first. Each returns the file's exact bytes. There is never a
 * fallback to the laptop once an image host is set. With the main host set, the Drive address comes
 * from backupSource, only when it is needed.
 */
export function imageSources(im: ManifestImage, kind: ImageKind): string[] {
  if (!HOSTED) return [`/images/${im[kind]}`]
  if (HOST_BASE) return [`${HOST_BASE}/${im[kind]}`]
  const id = im.drive?.[kind]
  if (!id) throw new Error(`Image ${im.key} (${kind}) has no Google Drive id.`)
  return [driveUrl(id)]
}

let backupIds: Promise<Map<string, ManifestImage['drive']>> | null = null

/** The same file on Google Drive, for when the main host failed. Null if there is no backup to try. */
export async function backupSource(im: ManifestImage, kind: ImageKind): Promise<string | null> {
  if (!HOST_BASE || !DRIVE_MODE) return null
  backupIds ??= fetchFullList().then((m) => new Map(m.samples.flatMap((s) => s.images.map((x) => [x.key, x.drive] as const))))
  try {
    const id = (await backupIds).get(im.key)?.[kind]
    return id ? driveUrl(id) : null
  } catch {
    backupIds = null // offline just now: the next failed image asks again
    return null
  }
}

/** The first address to try (also the key under which the image counts as loaded). */
export function imageSrc(im: ManifestImage, kind: ImageKind): string {
  return imageSources(im, kind)[0]
}

/** Adds a cache-busting value for a manual retry. */
export function withRetry(url: string, n: number): string {
  return n ? `${url}${url.includes('?') ? '&' : '?'}r=${n}` : url
}

function isManifest(v: unknown): v is Manifest {
  const m = v as Manifest
  return !!m && Array.isArray(m.samples) && m.samples.every((s) => typeof s.code === 'string' && Array.isArray(s.images))
}

async function fetchFullList(): Promise<Manifest> {
  const res = await fetch(MANIFEST_URL, { cache: 'no-cache' })
  if (!res.ok) throw new Error(`The image list could not be loaded (${res.status}).`)
  const data: unknown = await res.json()
  if (!isManifest(data)) throw new Error('The image list is not in the expected format.')
  if (DRIVE_MODE) {
    const report = checkDriveIds(data)
    if (!driveReportOk(report)) throw new Error(`The image list is incomplete: ${describeDriveReport(report)}. Please tell an admin.`)
  }
  return data
}

let list: Promise<Manifest> | null = null

/**
 * The image list. Asked for as soon as the app starts (main.tsx), so it downloads while the sign-in
 * is still being checked; later calls share that download. A failed one is tried again next time.
 */
export function loadManifest(): Promise<Manifest> {
  list ??= (HOST_BASE ? import('virtual:sample-list').then((m) => unpackList(m.default as PackedList)) : fetchFullList()).catch((e: unknown) => {
    list = null
    throw HOST_BASE ? new Error('The image list could not be loaded. Reload the page to try again.') : e
  })
  return list
}
