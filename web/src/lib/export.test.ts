import { describe, expect, it } from 'vitest'
import { applyScoped, emptyData, newAnnotation, scopedData, setAllNegative, startOwnAnswer, toggleGroup, updateFinding, type Annotation } from './annotation'
import { exportJson, IMAGE_HEADER, imageRows, SAMPLE_HEADER, sampleRows, toCsv } from './export'
import type { Manifest } from './manifest'
import { teamProgress } from './teamProgress'

const img = (key: string) => ({ key, full: `full/${key}.webp`, preview: '', thumb: '', width: 1, height: 1, bytes: 1 })
const manifest: Manifest = {
  dataset: 'test',
  version: 'v1',
  sampleCount: 3,
  imageCount: 4,
  samples: [
    { code: 'S-0001', images: [img('a1'), img('a2'), img('a3')] },
    { code: 'S-0002', images: [img('b1')] },
    { code: 'S-0003', images: [] },
  ],
}

/** S-0001: speckled AC-4 2+ for the sample, image 2 negative on its own; image 3 unusable. Submitted by Sidra. */
function s1(): Annotation {
  let d = setAllNegative(emptyData(['a1', 'a2', 'a3']))
  d = toggleGroup(d, 'nuclear', 'n-speckled')
  d = updateFinding(d, 'nuclear', 'n-speckled', { code: 'AC-4', intensity: '2+' })
  d = startOwnAnswer(d, 'a2')
  d = applyScoped(d, 'a2', { ...scopedData(d, 'a2'), nuclear: { status: 'negative', findings: [] } })
  d = { ...d, imageQuality: { ...d.imageQuality, a3: 'unusable' }, confidence: 'borderline', note: '=SUM(A1)' }
  const a = newAnnotation('S-0001', ['a1', 'a2', 'a3'], { userId: 'u1', name: 'Sidra' }, new Date('2026-12-09T08:00:00Z'))
  return { ...a, data: d, status: 'submitted', submittedAt: '2026-12-09T08:05:00Z', updatedAt: '2026-12-09T08:05:00Z', secondsSpent: 150 }
}
function s2(): Annotation {
  const a = newAnnotation('S-0002', ['b1'], { userId: 'u2', name: 'Dr. Sabiha' }, new Date('2026-12-09T09:00:00Z'))
  return { ...a, data: { ...setAllNegative(a.data), confidence: 'confident' } }
}

describe('sample rows', () => {
  it('has one row per answered sample in pool order with readable and machine columns', () => {
    const rows = sampleRows(manifest, [s2(), s1()])
    expect(rows.map((r) => r[0])).toEqual(['S-0001', 'S-0002'])
    const r = Object.fromEntries(SAMPLE_HEADER.map((h, i) => [h, rows[0][i]]))
    expect(r).toMatchObject({
      status: 'submitted',
      annotator: 'Sidra',
      image_count: 3,
      images_unusable: 1,
      images_with_own_answer: 1,
      nuclear_status: 'Positive',
      nuclear_groups: 'n-speckled',
      nuclear_codes: 'AC-4',
      nuclear_intensities: '2+',
      cytoplasmic_status: 'Negative',
      ana_result: 'Positive',
      confidence: 'Borderline',
      minutes_spent: 2.5,
    })
  })
})

describe('image rows', () => {
  it('gives every image the answer that applies to it', () => {
    const rows = imageRows(manifest, [s1()])
    const col = (h: string) => rows.map((r) => r[IMAGE_HEADER.indexOf(h)])
    expect(col('image_no')).toEqual([1, 2, 3])
    expect(col('answer_source')).toEqual(['sample answer', 'own answer', 'sample answer'])
    expect(col('nuclear_status')).toEqual(['Positive', 'Negative', 'Positive'])
    expect(col('quality')).toEqual(['Good', 'Good', 'Unusable'])
    expect(col('ana_result')).toEqual(['Positive', 'Negative', 'Not assessable'])
  })
})

describe('csv', () => {
  it('opens cleanly in Excel: BOM, CRLF, quoting, and no formulas from typed notes', () => {
    const csv = toCsv(['a', 'b'], [['x, y', '=SUM(A1)'], ['say "hi"', null]])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toBe('\uFEFFa,b\r\n"x, y",\'=SUM(A1)\r\n"say ""hi""",\r\n')
  })
})

describe('json', () => {
  it('keeps the full answers with each sample’s image keys', () => {
    const j = JSON.parse(exportJson(manifest, [s1()], new Date('2026-12-09T10:00:00Z')))
    expect(j.kind).toBe('ana-portal-export')
    expect(j.samples[0].imageKeys).toEqual(['a1', 'a2', 'a3'])
    expect(j.samples[0].data.imageAnswers.a2.nuclear.status).toBe('negative')
  })
})

describe('team progress', () => {
  it('counts finished, drafts, borderline, today and average time per person, listing idle team members', () => {
    const rows = teamProgress([s1(), s2()], [{ id: 'u3', name: 'Ayesha' }], new Date('2026-12-09T12:00:00'))
    expect(rows.map((r) => [r.name, r.submitted, r.drafts])).toEqual([
      ['Sidra', 1, 0],
      ['Ayesha', 0, 0],
      ['Dr. Sabiha', 0, 1],
    ])
    expect(rows[0]).toMatchObject({ borderline: 1, withImageAnswers: 1, last7Days: 1, avgSeconds: 150 })
    expect(rows[1].lastActive).toBeNull()
  })
})
