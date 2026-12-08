import { describe, expect, it } from 'vitest'
import { createLocalAnnotationStore, TakenError } from './annotations'
import { newAnnotation } from '../lib/annotation'

function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  }
}

const sidra = { userId: 'u1', name: 'Sidra' }
const admin = { userId: 'u9', name: 'Arsalan' }

describe('local annotation store', () => {
  it('saves, updates and lists one answer per sample, and shows it in the pool', async () => {
    const store = createLocalAnnotationStore(memoryStorage())
    const a = newAnnotation('S-1', ['k'], sidra)
    await store.save(a, sidra)
    await store.save({ ...a, status: 'submitted' }, sidra)
    const all = await store.listAnswers()
    expect(all).toHaveLength(1)
    expect(all[0].status).toBe('submitted')
    expect((await store.listPool())[0]).toMatchObject({ sampleCode: 'S-1', status: 'submitted', annotatorName: 'Sidra' })
  })

  it('refuses a sample that belongs to someone else', async () => {
    const store = createLocalAnnotationStore(memoryStorage())
    await store.save(newAnnotation('S-1', ['k'], sidra), sidra)
    const other = newAnnotation('S-1', ['k'], { userId: 'u2', name: 'Dr. Sabiha' })
    await expect(store.save(other, { userId: 'u2', name: 'Dr. Sabiha' })).rejects.toBeInstanceOf(TakenError)
  })

  it('keeps a submitted sample submitted and records later edits, including an admin’s', async () => {
    const store = createLocalAnnotationStore(memoryStorage())
    const a = newAnnotation('S-1', ['k'], sidra)
    const first = await store.save({ ...a, status: 'submitted' }, sidra)
    await store.save({ ...first, status: 'draft', data: { ...first.data, note: 'changed' } }, sidra)
    const fixed = await store.save({ ...first, data: { ...first.data, note: 'admin fix' } }, admin)
    expect(fixed.status).toBe('submitted')
    expect(fixed.submittedAt).toBe(first.submittedAt)
    expect(fixed.annotatorName).toBe('Sidra')
    const history = await store.history('S-1')
    expect(history.map((h) => h.changedByName)).toEqual(['Arsalan', 'Sidra'])
  })
})
