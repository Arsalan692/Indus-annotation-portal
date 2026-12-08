import { describe, expect, it } from 'vitest'
import {
  anaResult,
  compartmentText,
  describeChanges,
  emptyData,
  setAllNegative,
  setStatus,
  toggleGroup,
  updateFinding,
  validate,
  type AnnotationData,
} from './annotation'
import { PATTERN_GROUPS } from '../config/patterns'

const fresh = () => emptyData(['a', 'b', 'c'])

function complete(d: AnnotationData): AnnotationData {
  return { ...d, confidence: 'confident' }
}

describe('catalogue', () => {
  it('has unique ids and every group has at least one option', () => {
    const ids = PATTERN_GROUPS.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const g of PATTERN_GROUPS) expect(g.options.length).toBeGreaterThan(0)
  })
})

describe('new sample', () => {
  it('marks every image Good and leaves every answer empty', () => {
    const d = fresh()
    expect(Object.values(d.imageQuality)).toEqual(['good', 'good', 'good'])
    expect(d.nuclear.status).toBeNull()
    expect(d.confidence).toBeNull()
  })
})

describe('validate', () => {
  it('asks for every compartment and confidence on an empty sample', () => {
    const targets = validate(fresh()).map((i) => i.target)
    expect(targets).toEqual(['nuclear', 'cytoplasmic', 'mitotic', 'confidence'])
  })

  it('accepts all negative with confidence', () => {
    expect(validate(complete(setAllNegative(fresh())))).toEqual([])
  })

  it('needs a pattern and an intensity for a positive compartment', () => {
    let d = complete(setAllNegative(fresh()))
    d = setStatus(d, 'nuclear', 'positive')
    expect(validate(d)[0].message).toMatch(/tick at least one pattern/)
    d = toggleGroup(d, 'nuclear', 'n-speckled')
    expect(validate(d)[0].message).toMatch(/intensity for Speckled/)
    d = updateFinding(d, 'nuclear', 'n-speckled', { intensity: '2+' })
    expect(validate(d)).toEqual([])
  })

  it('needs a description for Other', () => {
    let d = complete(setAllNegative(fresh()))
    d = toggleGroup(d, 'mitotic', 'm-other')
    d = updateFinding(d, 'mitotic', 'm-other', { intensity: '1+' })
    expect(validate(d).map((i) => i.target)).toEqual(['mitotic'])
    d = updateFinding(d, 'mitotic', 'm-other', { note: 'odd ring' })
    expect(validate(d)).toEqual([])
  })

  it('accepts "can’t assess" for mitotic', () => {
    let d = complete(setAllNegative(fresh()))
    d = setStatus(d, 'mitotic', 'not_assessable')
    expect(validate(d)).toEqual([])
  })

  it('skips all checks when every image is unusable', () => {
    const d = fresh()
    d.imageQuality = { a: 'unusable', b: 'unusable', c: 'unusable' }
    expect(validate(d)).toEqual([])
    expect(anaResult(d).result).toBe('Not assessable')
  })
})

describe('toggleGroup', () => {
  it('makes the compartment positive, pre-sets single-code groups, and removes on second tick', () => {
    let d = toggleGroup(fresh(), 'nuclear', 'n-homogeneous')
    expect(d.nuclear.status).toBe('positive')
    expect(d.nuclear.findings[0]).toMatchObject({ group: 'n-homogeneous', code: 'AC-1', intensity: null })
    d = toggleGroup(d, 'nuclear', 'n-speckled')
    expect(d.nuclear.findings[1].code).toBeNull()
    d = toggleGroup(d, 'nuclear', 'n-homogeneous')
    expect(d.nuclear.findings.map((f) => f.group)).toEqual(['n-speckled'])
  })

  it('keeps ticked patterns when switching to Negative and back', () => {
    let d = toggleGroup(fresh(), 'cytoplasmic', 'c-golgi')
    d = setStatus(d, 'cytoplasmic', 'negative')
    expect(compartmentText(d.cytoplasmic)).toBe('Negative')
    d = setStatus(d, 'cytoplasmic', 'positive')
    expect(d.cytoplasmic.findings).toHaveLength(1)
  })
})

describe('describeChanges', () => {
  it('lists each changed part in plain words, and nothing when equal', () => {
    const before = complete(setAllNegative(fresh()))
    let after = toggleGroup(before, 'nuclear', 'n-speckled')
    after = updateFinding(after, 'nuclear', 'n-speckled', { code: 'AC-4', intensity: '2+' })
    after = { ...after, confidence: 'borderline', imageQuality: { ...after.imageQuality, b: 'blurry' } }
    expect(describeChanges(before, after)).toEqual([
      'Nuclear: Negative → Speckled (Fine, AC-4) 2+',
      'Image 2 quality: Good → Blurry',
      'Confidence: Confident → Borderline',
    ])
    expect(describeChanges(before, before)).toEqual([])
  })
})

describe('anaResult', () => {
  it('comes from the nuclear row only, with the strongest intensity', () => {
    let d = complete(setAllNegative(fresh()))
    d = toggleGroup(d, 'cytoplasmic', 'c-fibrillar')
    d = updateFinding(d, 'cytoplasmic', 'c-fibrillar', { intensity: '3+' })
    expect(anaResult(d)).toEqual({ result: 'Negative', grade: null })
    d = toggleGroup(d, 'nuclear', 'n-homogeneous')
    d = toggleGroup(d, 'nuclear', 'n-speckled')
    d = updateFinding(d, 'nuclear', 'n-homogeneous', { intensity: '1+' })
    d = updateFinding(d, 'nuclear', 'n-speckled', { intensity: '2+', code: 'AC-4' })
    expect(anaResult(d)).toEqual({ result: 'Positive', grade: '2+ Positive' })
    expect(compartmentText(d.nuclear)).toBe('Homogeneous (AC-1) 1+; Speckled (Fine, AC-4) 2+')
  })
})
