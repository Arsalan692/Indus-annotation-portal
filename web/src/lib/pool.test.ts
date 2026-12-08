import { describe, expect, it } from 'vitest'
import { canEdit, continueTarget, mergePool, mine, nextFree, poolCounts, takenBy, type PoolEntry } from './pool'
import { newAnnotation, type Annotation } from './annotation'

const order = ['S-1', 'S-2', 'S-3', 'S-4']
const NOW = Date.parse('2026-12-08T12:00:00Z')

function ann(code: string, userId: string, status: Annotation['status'] = 'submitted'): Annotation {
  return { ...newAnnotation(code, ['k'], { userId, name: userId.toUpperCase() }), status }
}

function reservation(code: string, userId: string, minutesLeft: number): PoolEntry {
  return {
    sampleCode: code,
    status: null,
    annotatorId: null,
    annotatorName: null,
    updatedAt: null,
    reservedBy: userId,
    reservedByName: userId.toUpperCase(),
    reservedUntil: new Date(NOW + minutesLeft * 60_000).toISOString(),
  }
}

const pool = (answers: Annotation[] = [], reservations: PoolEntry[] = []) => mergePool(reservations, answers)
const answers = (...a: Annotation[]) => new Map(a.map((x) => [x.sampleCode, x]))

describe('nextFree', () => {
  it('returns the first sample nobody has started', () => {
    expect(nextFree(order, pool(), 'a', undefined, undefined, NOW)).toBe('S-1')
    expect(nextFree(order, pool([ann('S-1', 'a'), ann('S-2', 'b', 'draft')]), 'a', undefined, undefined, NOW)).toBe('S-3')
  })

  it('continues after the current sample and wraps round', () => {
    expect(nextFree(order, pool(), 'a', 'S-2', undefined, NOW)).toBe('S-3')
    expect(nextFree(order, pool([ann('S-4', 'a')]), 'a', 'S-3', undefined, NOW)).toBe('S-1')
  })

  it('never returns the current or excluded samples, and null when nothing is free', () => {
    expect(nextFree(['S-1'], pool(), 'a', 'S-1', undefined, NOW)).toBeNull()
    expect(nextFree(order, pool(), 'a', undefined, new Set(['S-1', 'S-2']), NOW)).toBe('S-3')
    expect(nextFree(order, pool(order.map((c) => ann(c, 'a'))), 'a', undefined, undefined, NOW)).toBeNull()
  })

  it('skips samples someone else has reserved, but not your own or expired ones', () => {
    expect(nextFree(order, pool([], [reservation('S-1', 'b', 10)]), 'a', undefined, undefined, NOW)).toBe('S-2')
    expect(nextFree(order, pool([], [reservation('S-1', 'a', 10)]), 'a', undefined, undefined, NOW)).toBe('S-1')
    expect(nextFree(order, pool([], [reservation('S-1', 'b', -1)]), 'a', undefined, undefined, NOW)).toBe('S-1')
  })
})

describe('canEdit and takenBy', () => {
  it('lets the owner and admins edit; others see who has it', () => {
    const p = pool([ann('S-1', 'a')], [reservation('S-2', 'b', 10)])
    expect(canEdit('S-1', p, 'a', false, NOW)).toBe(true)
    expect(canEdit('S-1', p, 'b', false, NOW)).toBe(false)
    expect(canEdit('S-1', p, 'c', true, NOW)).toBe(true)
    expect(canEdit('S-2', p, 'a', false, NOW)).toBe(false)
    expect(canEdit('S-3', p, 'a', false, NOW)).toBe(true)
    expect(takenBy('S-1', p, 'b', NOW)).toEqual({ name: 'A', finished: true })
    expect(takenBy('S-2', p, 'a', NOW)).toEqual({ name: 'B', finished: false })
    expect(takenBy('S-1', p, 'a', NOW)).toBeNull()
  })
})

describe('poolCounts', () => {
  it('counts team and personal progress; reservations are not progress', () => {
    const p = pool([ann('S-1', 'a'), ann('S-2', 'b'), ann('S-3', 'a', 'draft')], [reservation('S-4', 'b', 10)])
    expect(poolCounts(order, p, 'a')).toEqual({ total: 4, submitted: 2, submittedByMe: 1, inProgress: 1, myDrafts: 1, free: 1 })
  })

  it('adds up to the total', () => {
    const c = poolCounts(order, pool([ann('S-1', 'a'), ann('S-2', 'b', 'draft')]), 'a')
    expect(c.submitted + c.inProgress + c.free).toBe(c.total)
  })
})

describe('continueTarget', () => {
  it('resumes your own draft before taking a new sample', () => {
    expect(continueTarget(order, pool([ann('S-3', 'a', 'draft')]), 'a')).toBe('S-3')
    expect(continueTarget(order, pool([ann('S-3', 'b', 'draft')]), 'a')).toBe('S-1')
    expect(continueTarget(order, pool(order.map((c) => ann(c, 'b'))), 'a')).toBeNull()
  })
})

describe('mergePool', () => {
  it('keeps a reservation alongside the answer that replaced it', () => {
    const m = mergePool([reservation('S-1', 'a', 10)], [ann('S-1', 'a', 'draft')])
    expect(m.get('S-1')).toMatchObject({ status: 'draft', annotatorId: 'a', reservedBy: 'a' })
  })
})

describe('mine', () => {
  it('lists only your answers, newest first', () => {
    const older = { ...ann('S-1', 'a'), updatedAt: '2026-12-08T10:00:00.000Z' }
    const newer = { ...ann('S-2', 'a'), updatedAt: '2026-12-08T11:00:00.000Z' }
    expect(mine(answers(older, newer, ann('S-3', 'b')), 'a').map((x) => x.sampleCode)).toEqual(['S-2', 'S-1'])
  })
})
