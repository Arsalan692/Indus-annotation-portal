import { describe, expect, it } from 'vitest'
import { greeting, shortName } from './greeting'

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(greeting(new Date(2026, 11, 8, 9))).toBe('Good morning')
    expect(greeting(new Date(2026, 11, 8, 14))).toBe('Good afternoon')
    expect(greeting(new Date(2026, 11, 8, 20))).toBe('Good evening')
  })
})

describe('shortName', () => {
  it('keeps the Dr. title with the first name', () => {
    expect(shortName('Dr. Sabiha Anis')).toBe('Dr. Sabiha')
    expect(shortName('dr Hamna')).toBe('Dr. Hamna')
    expect(shortName('Sidra Abdul Jabbar')).toBe('Sidra')
  })
})
