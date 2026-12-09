import { describe, expect, it } from 'vitest'
import {
  anaResult,
  answerForImage,
  applyScoped,
  canHaveOwnAnswer,
  describeChanges,
  emptyData,
  ownAnswerDiffers,
  ownAnswerKeys,
  removeOwnAnswer,
  scopedData,
  setAllNegative,
  setImageQuality,
  startOwnAnswer,
  toggleGroup,
  updateFinding,
  validate,
  type AnnotationData,
} from './annotation'

/** A finished three-image sample: nuclear homogeneous 2+, cytoplasmic and mitotic negative. */
function finished(): AnnotationData {
  let d = setAllNegative(emptyData(['a', 'b', 'c']))
  d = toggleGroup(d, 'nuclear', 'n-homogeneous')
  d = updateFinding(d, 'nuclear', 'n-homogeneous', { intensity: '2+' })
  return { ...d, confidence: 'confident' }
}

/** Edits image `key`'s own answer the way the screen does. */
const editImage = (d: AnnotationData, key: string, edit: (v: AnnotationData) => AnnotationData) => applyScoped(d, key, edit(scopedData(d, key)))

describe("an image's own answer", () => {
  it('starts as a copy of the sample answer and is independent of it', () => {
    const d = startOwnAnswer(finished(), 'b')
    expect(ownAnswerKeys(d)).toEqual(['b'])
    expect(ownAnswerDiffers(d, 'b')).toBe(false)
    expect(validate(d)).toEqual([])
    // Changing the image's answer leaves the sample's alone, and the other way round.
    const changed = editImage(d, 'b', (v) => ({ ...v, nuclear: { status: 'negative', findings: v.nuclear.findings } }))
    expect(changed.nuclear.status).toBe('positive')
    expect(changed.imageAnswers!.b.nuclear.status).toBe('negative')
    expect(ownAnswerDiffers(changed, 'b')).toBe(true)
    expect(anaResult(changed).result).toBe('Positive')
    expect(anaResult(scopedData(changed, 'b')).result).toBe('Negative')
  })

  it('gives each image the answer that applies to it', () => {
    const d = editImage(startOwnAnswer(finished(), 'c'), 'c', (v) => ({ ...v, nuclear: { status: 'negative', findings: [] } }))
    expect(answerForImage(d, 'a').nuclear.status).toBe('positive')
    expect(answerForImage(d, 'c').nuclear.status).toBe('negative')
  })

  it('keeps confidence and note on the sample when edited from an image', () => {
    const d = editImage(startOwnAnswer(finished(), 'b'), 'b', (v) => ({ ...v, note: 'checked', confidence: 'borderline' }))
    expect(d.note).toBe('checked')
    expect(d.confidence).toBe('borderline')
  })

  it("reports problems in an image's answer with the image number", () => {
    const d = editImage(startOwnAnswer(finished(), 'c'), 'c', (v) => toggleGroup(v, 'cytoplasmic', 'c-reticular'))
    const issues = validate(d)
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ target: 'cytoplasmic', image: 'c' })
    expect(issues[0].message).toMatch(/^Image 3, Cytoplasmic: choose an intensity/)
  })

  it('is removed again, and when its image is marked Unusable', () => {
    const d = startOwnAnswer(startOwnAnswer(finished(), 'a'), 'b')
    expect(ownAnswerKeys(removeOwnAnswer(d, 'a'))).toEqual(['b'])
    const unusable = setImageQuality(d, 'b', 'unusable')
    expect(ownAnswerKeys(unusable)).toEqual(['a'])
    expect(canHaveOwnAnswer(unusable, 'b')).toBe(false)
  })

  it('is not offered for a single-image sample', () => {
    expect(canHaveOwnAnswer(emptyData(['only']), 'only')).toBe(false)
  })

  it('works with answers saved before image answers existed', () => {
    const old = finished()
    delete old.imageAnswers
    expect(ownAnswerKeys(old)).toEqual([])
    expect(validate(old)).toEqual([])
    expect(scopedData(old, 'a')).toBe(old)
  })

  it('appears in the change history', () => {
    const before = finished()
    const added = startOwnAnswer(before, 'b')
    expect(describeChanges(before, added)).toEqual([
      'Image 2: own answer added (Nuclear Homogeneous (AC-1) 2+; Cytoplasmic Negative; Mitotic Negative)',
    ])
    const edited = editImage(added, 'b', (v) => ({ ...v, nuclear: { status: 'negative', findings: [] } }))
    expect(describeChanges(added, edited)).toEqual(['Image 2 nuclear: Homogeneous (AC-1) 2+ → Negative'])
    expect(describeChanges(edited, removeOwnAnswer(edited, 'b'))).toEqual(['Image 2: own answer removed'])
  })
})
