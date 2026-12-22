import { describe, expect, it } from 'vitest'
import { describeChanges, emptyData, newAnnotation, setAllNegative, titerText, validate, type AnnotationData } from './annotation'
import { exportJson, IMAGE_HEADER, imageRows, SAMPLE_HEADER, sampleRows } from './export'
import type { Manifest } from './manifest'

const done = (): AnnotationData => ({ ...setAllNegative(emptyData(['a'])), confidence: 'confident' })
const manifest: Manifest = {
  dataset: 't', version: 'v', sampleCount: 1, imageCount: 1,
  samples: [{ code: 'S-0001', images: [{ key: 'a', full: '', preview: '', thumb: '', width: 1, height: 1, bytes: 1 }] }],
}
const saved = (data: AnnotationData) => ({ ...newAnnotation('S-0001', ['a'], { userId: 'u', name: 'N' }), data })

describe('estimated titer', () => {
  it('is never required, even as Other left blank', () => {
    expect(validate(done())).toEqual([])
    expect(validate({ ...done(), titer: 'other', titerOther: ' ' })).toEqual([])
    expect(titerText({ ...done(), titer: 'other', titerOther: ' ' })).toBe('')
  })
  it('ignores old typed text once a listed value is chosen or it is cleared', () => {
    expect(titerText({ ...done(), titer: '1:160', titerOther: '1:1280' })).toBe('1:160')
    expect(titerText({ ...done(), titer: null, titerOther: '1:1280' })).toBe('')
  })
  it('appears in the change history', () => {
    expect(describeChanges(done(), { ...done(), titer: '1:80' })).toEqual(['Estimated titer: not given → 1:80'])
    expect(describeChanges({ ...done(), titer: '1:80' }, { ...done(), titer: 'other', titerOther: '1:1280' })).toEqual(['Estimated titer: 1:80 → 1:1280'])
  })
  it('is written so Excel cannot turn it into a time, with every row matching its header', () => {
    const a = saved({ ...done(), titer: 'other', titerOther: '1:1280' })
    const s = sampleRows(manifest, [a])[0]
    const i = imageRows(manifest, [a])[0]
    expect(s).toHaveLength(SAMPLE_HEADER.length)
    expect(i).toHaveLength(IMAGE_HEADER.length)
    expect(s[SAMPLE_HEADER.indexOf('estimated_titer')]).toBe('1 in 1280')
    expect(i[IMAGE_HEADER.indexOf('sample_estimated_titer')]).toBe('1 in 1280')
    expect(JSON.parse(exportJson(manifest, [a])).samples[0].data.titerOther).toBe('1:1280')
  })
  it('exports "Not given" when nothing was chosen, also for answers from before the titer existed', () => {
    expect(sampleRows(manifest, [saved(done())])[0][SAMPLE_HEADER.indexOf('estimated_titer')]).toBe('Not given')
  })
})
