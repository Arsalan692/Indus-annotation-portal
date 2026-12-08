import { describe, expect, it } from 'vitest'
import { formatDuration, isSameDay, relativeTime } from './time'

const now = new Date(2026, 11, 8, 18, 0, 0)
const ago = (s: number) => new Date(now.getTime() - s * 1000).toISOString()

describe('relativeTime', () => {
  it('reads naturally', () => {
    expect(relativeTime(ago(10), now)).toBe('just now')
    expect(relativeTime(ago(5 * 60), now)).toBe('5 min ago')
    expect(relativeTime(ago(3 * 3600), now)).toBe('3 h ago')
    expect(relativeTime(ago(30 * 3600), now)).toBe('yesterday')
    expect(relativeTime(ago(10 * 86400), now)).not.toMatch(/ago|today|yesterday/)
  })
})

describe('formatDuration', () => {
  it('uses the largest sensible units', () => {
    expect(formatDuration(45)).toBe('45 s')
    expect(formatDuration(80)).toBe('1 min 20 s')
    expect(formatDuration(120)).toBe('2 min')
    expect(formatDuration(3720)).toBe('1 h 2 min')
  })
})

describe('isSameDay', () => {
  it('compares calendar days', () => {
    expect(isSameDay(ago(3600), now)).toBe(true)
    expect(isSameDay(ago(20 * 3600), now)).toBe(false)
  })
})
