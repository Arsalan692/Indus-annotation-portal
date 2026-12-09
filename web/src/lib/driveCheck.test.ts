import { describe, expect, it } from 'vitest'
import { checkDriveIds, describeDriveReport, driveReportOk } from './driveCheck'

const img = (key: string, ids?: Partial<Record<'full' | 'preview' | 'thumb', string>>) => ({ key, drive: ids })
const all = (p: string) => ({ full: `${p}f`, preview: `${p}p`, thumb: `${p}t` })

describe('checkDriveIds', () => {
  it('accepts a list where every image has three distinct Drive ids', () => {
    const r = checkDriveIds({ imageCount: 2, samples: [{ code: 'S-0001', images: [img('a', all('a')), img('b', all('b'))] }] })
    expect(driveReportOk(r)).toBe(true)
    expect(r.images).toBe(2)
  })

  it('reports each missing id with sample, image number and size', () => {
    const r = checkDriveIds({
      samples: [{ code: 'S-0002', images: [img('a', all('a')), img('b', { full: 'bf', preview: 'bp' }), img('c')] }],
    })
    expect(driveReportOk(r)).toBe(false)
    expect(r.missing).toEqual(['S-0002 image 2 (thumb)', 'S-0002 image 3 (full)', 'S-0002 image 3 (preview)', 'S-0002 image 3 (thumb)'])
    expect(describeDriveReport(r)).toContain('4 Drive ids missing')
  })

  it('reports an id used for two files', () => {
    const r = checkDriveIds({ samples: [{ code: 'S-0003', images: [img('a', all('a')), img('b', { full: 'af', preview: 'bp', thumb: 'bt' })] }] })
    expect(r.duplicates).toEqual(['af'])
    expect(driveReportOk(r)).toBe(false)
  })

  it('reports a list whose declared image count does not match', () => {
    const r = checkDriveIds({ imageCount: 3, samples: [{ code: 'S-0004', images: [img('a', all('a'))] }] })
    expect(r.countMismatch).toBe('the list declares 3 images but contains 1')
    expect(driveReportOk(r)).toBe(false)
  })
})
