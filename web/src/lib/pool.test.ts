import { describe, expect, it } from 'vitest'
import { canEdit, continueTarget, mine, nextFree, poolCounts } from './pool'
import { newAnnotation, type Annotation } from './annotation'

const order = ['S-1', 'S-2', 'S-3', 'S-4']

function ann(code: string, userId: string, status: Annotation['status'] = 'submitted'): Annotation {
  return { ...newAnnotation(code, ['k'], { userId, name: userId }), status }
}

const map = (...a: Annotation[]) => new Map(a.map((x) => [x.sampleCode, x]))

describe('nextFree', () => {
  it('returns the first sample nobody has started', () => {
    expect(nextFree(order, map())).toBe('S-1')
    expect(nextFree(order, map(ann('S-1', 'a'), ann('S-2', 'b', 'draft')))).toBe('S-3')
  })

  it('continues after the current sample and wraps round', () => {
    expect(nextFree(order, map(), 'S-2')).toBe('S-3')
    expect(nextFree(order, map(ann('S-4', 'a')), 'S-3')).toBe('S-1')
  })

  it('never returns the current or excluded samples, and null when nothing is free', () => {
    expect(nextFree(['S-1'], map(), 'S-1')).toBeNull()
    expect(nextFree(order, map(), undefined, new Set(['S-1', 'S-2']))).toBe('S-3')
    expect(nextFree(order, map(...order.map((c) => ann(c, 'a'))))).toBeNull()
  })
})

describe('canEdit', () => {
  it('lets the owner edit and blocks others', () => {
    const m = map(ann('S-1', 'a'))
    expect(canEdit('S-1', m, 'a')).toBe(true)
    expect(canEdit('S-1', m, 'b')).toBe(false)
    expect(canEdit('S-2', m, 'b')).toBe(true)
  })
})

describe('poolCounts', () => {
  it('counts team and personal progress', () => {
    const m = map(ann('S-1', 'a'), ann('S-2', 'b'), ann('S-3', 'a', 'draft'))
    expect(poolCounts(order, m, 'a')).toEqual({ total: 4, submitted: 2, submittedByMe: 1, inProgress: 1, myDrafts: 1, free: 1 })
  })

  it('adds up to the total', () => {
    const m = map(ann('S-1', 'a'), ann('S-2', 'b', 'draft'))
    const c = poolCounts(order, m, 'a')
    expect(c.submitted + c.inProgress + c.free).toBe(c.total)
  })
})

describe('continueTarget', () => {
  it('resumes your own draft before taking a new sample', () => {
    expect(continueTarget(order, map(ann('S-3', 'a', 'draft')), 'a')).toBe('S-3')
    expect(continueTarget(order, map(ann('S-3', 'b', 'draft')), 'a')).toBe('S-1')
    expect(continueTarget(order, map(...order.map((c) => ann(c, 'b'))), 'a')).toBeNull()
  })
})

describe('mine', () => {
  it('lists only your answers, newest first', () => {
    const older = { ...ann('S-1', 'a'), updatedAt: '2026-12-08T10:00:00.000Z' }
    const newer = { ...ann('S-2', 'a'), updatedAt: '2026-12-08T11:00:00.000Z' }
    expect(mine(map(older, newer, ann('S-3', 'b')), 'a').map((x) => x.sampleCode)).toEqual(['S-2', 'S-1'])
  })
})
