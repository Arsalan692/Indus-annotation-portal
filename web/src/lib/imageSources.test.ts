import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ManifestImage } from './manifest'

const im: ManifestImage = {
  key: 'k1',
  full: 'full/k1.webp',
  preview: 'preview/k1.webp',
  thumb: 'thumb/k1.webp',
  width: 10,
  height: 10,
  bytes: 1,
  drive: { full: 'DF', preview: 'DP', thumb: 'DT' },
}

async function load(env: Record<string, string>) {
  vi.resetModules()
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
  return import('./manifest')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('image sources', () => {
  const full = {
    dataset: 'd', version: 'v', sampleCount: 1, imageCount: 1, samples: [{ code: 'S-0001', images: [im] }],
  }
  const hosted = { VITE_IMAGE_BASE_URL: 'https://img.example.dev/', VITE_GOOGLE_API_KEY: 'KEY', VITE_MANIFEST_URL: '' }

  it('uses the main host, and fetches the Drive ids only when an image has failed', async () => {
    const fetched = vi.fn(async () => new Response(JSON.stringify(full)))
    vi.stubGlobal('fetch', fetched)
    const m = await load(hosted)
    expect(m.imageSources(im, 'full')).toEqual(['https://img.example.dev/full/k1.webp'])
    expect(fetched).not.toHaveBeenCalled()
    const light = { ...im, drive: undefined }
    expect(await m.backupSource(light, 'full')).toBe('https://www.googleapis.com/drive/v3/files/DF?alt=media&key=KEY')
    expect(await m.backupSource(light, 'thumb')).toContain('/DT?')
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('asks for the backup list again after a failed attempt', async () => {
    const fetched = vi.fn(async () => new Response(JSON.stringify(full)))
    fetched.mockRejectedValueOnce(new Error('offline'))
    vi.stubGlobal('fetch', fetched)
    const m = await load(hosted)
    expect(await m.backupSource(im, 'full')).toBeNull()
    expect(await m.backupSource(im, 'full')).toContain('/DF?')
  })

  it('refuses an image without its Drive id when Drive is the only host', async () => {
    const m = await load({ VITE_IMAGE_BASE_URL: '', VITE_GOOGLE_API_KEY: 'KEY' })
    expect(() => m.imageSources({ ...im, drive: { full: 'DF' } }, 'thumb')).toThrow(/no Google Drive id/)
  })

  it('uses the dev server only when no host is configured', async () => {
    const m = await load({ VITE_IMAGE_BASE_URL: '', VITE_GOOGLE_API_KEY: '' })
    expect(m.HOSTED).toBe(false)
    expect(m.imageSources(im, 'preview')).toEqual(['/images/preview/k1.webp'])
  })

  it('adds a retry value to either kind of address', async () => {
    const m = await load({})
    expect(m.withRetry('https://a/x.webp', 2)).toBe('https://a/x.webp?r=2')
    expect(m.withRetry('https://g/f?alt=media&key=K', 1)).toBe('https://g/f?alt=media&key=K&r=1')
    expect(m.withRetry('https://a/x.webp', 0)).toBe('https://a/x.webp')
  })
})
