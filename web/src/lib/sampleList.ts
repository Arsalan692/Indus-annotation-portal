/**
 * The compact image list that ships with the app. The full list (public/manifest.json) is mostly
 * Google Drive ids, needed only when the main image host fails; leaving them out makes the list about
 * ten times smaller. Kept free of import.meta.env so the build config can import it too.
 */

interface ListImage {
  key: string
  full: string
  preview: string
  thumb: string
  width: number
  height: number
}

interface ListManifest {
  dataset: string
  version: string
  sampleCount: number
  imageCount: number
  samples: { code: string; images: ListImage[] }[]
}

/** [key, width, height, extension of the full file] */
type PackedImage = [string, number, number, string]

export interface PackedList {
  dataset: string
  version: string
  samples: [string, PackedImage[]][]
}

export function packList(m: ListManifest): PackedList {
  const packed: PackedList = {
    dataset: m.dataset,
    version: m.version,
    samples: m.samples.map((s) => [s.code, s.images.map((im): PackedImage => [im.key, im.width, im.height, im.full.slice(im.full.lastIndexOf('.') + 1)])]),
  }
  // File names are rebuilt from the key; refuse a list where that would give a wrong address.
  const back = unpackList(packed)
  m.samples.forEach((s, i) =>
    s.images.forEach((im, j) => {
      const b = back.samples[i].images[j]
      if (b.full !== im.full || b.preview !== im.preview || b.thumb !== im.thumb) throw new Error(`Unexpected file name for ${s.code} image ${j + 1}`)
    }),
  )
  return packed
}

export function unpackList(p: PackedList): ListManifest {
  const samples = p.samples.map(([code, images]) => ({
    code,
    images: images.map(([key, width, height, ext]) => ({ key, width, height, full: `full/${key}.${ext}`, preview: `preview/${key}.webp`, thumb: `thumb/${key}.webp` })),
  }))
  return { dataset: p.dataset, version: p.version, sampleCount: samples.length, imageCount: samples.reduce((n, s) => n + s.images.length, 0), samples }
}
