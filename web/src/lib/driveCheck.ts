/**
 * Checks that every image in the image list can be loaded from Google Drive: each image has a
 * Drive id for its full, preview and thumbnail file, and no two entries share an id.
 * Used when the portal starts and when it is built, so an incomplete list is never used.
 * Kept free of import.meta.env so the build config can import it too.
 */

const KINDS = ['full', 'preview', 'thumb'] as const

interface CheckImage {
  key: string
  drive?: Partial<Record<(typeof KINDS)[number], string>>
}

interface CheckManifest {
  imageCount?: number
  samples: { code: string; images: CheckImage[] }[]
}

export interface DriveReport {
  images: number
  /** "S-0105 image 2 (full)" for each missing Drive id. */
  missing: string[]
  /** Drive ids that appear more than once. */
  duplicates: string[]
  /** Set when the number of images differs from the count the list declares. */
  countMismatch: string | null
}

export function checkDriveIds(m: CheckManifest): DriveReport {
  const missing: string[] = []
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  let images = 0
  for (const s of m.samples) {
    s.images.forEach((im, i) => {
      images += 1
      for (const kind of KINDS) {
        const id = im.drive?.[kind]
        if (!id) missing.push(`${s.code} image ${i + 1} (${kind})`)
        else if (seen.has(id)) duplicates.add(id)
        else seen.add(id)
      }
    })
  }
  const countMismatch =
    typeof m.imageCount === 'number' && m.imageCount !== images
      ? `the list declares ${m.imageCount} images but contains ${images}`
      : null
  return { images, missing, duplicates: [...duplicates], countMismatch }
}

export function driveReportOk(r: DriveReport): boolean {
  return r.missing.length === 0 && r.duplicates.length === 0 && r.countMismatch === null
}

export function describeDriveReport(r: DriveReport): string {
  const parts: string[] = []
  if (r.missing.length) parts.push(`${r.missing.length} Drive ids missing (first: ${r.missing.slice(0, 3).join(', ')})`)
  if (r.duplicates.length) parts.push(`${r.duplicates.length} Drive ids used twice`)
  if (r.countMismatch) parts.push(r.countMismatch)
  return parts.join('; ')
}
