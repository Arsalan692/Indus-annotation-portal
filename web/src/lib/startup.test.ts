import fs from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWithRetry } from '../store/supabaseClient'
import type { Manifest } from './manifest'
import { packList, unpackList } from './sampleList'

afterEach(() => vi.unstubAllGlobals())

describe('compact image list', () => {
  const full = JSON.parse(fs.readFileSync('public/manifest.json', 'utf8')) as Manifest
  it('keeps every sample, image, address and size of the real list', () => {
    const back = unpackList(JSON.parse(JSON.stringify(packList(full))))
    expect(back.sampleCount).toBe(full.sampleCount)
    expect(back.imageCount).toBe(full.imageCount)
    const strip = (m: Pick<Manifest, 'samples'>) =>
      m.samples.map((s) => [s.code, s.images.map((i) => [i.key, i.full, i.preview, i.thumb, i.width, i.height])])
    expect(strip(back)).toEqual(strip(full))
  })
})

describe('loading requests', () => {
  it('are tried once more after a failure', async () => {
    const f = vi.fn(async () => new Response('ok'))
    f.mockRejectedValueOnce(new Error('stalled'))
    vi.stubGlobal('fetch', f)
    expect(await (await fetchWithRetry('https://x/rest/v1/profiles')).text()).toBe('ok')
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('never repeats a save', async () => {
    const f = vi.fn(async () => { throw new Error('offline') })
    vi.stubGlobal('fetch', f)
    await expect(fetchWithRetry('https://x/rest/v1/annotations', { method: 'POST' })).rejects.toThrow('offline')
    expect(f).toHaveBeenCalledTimes(1)
  })
})
