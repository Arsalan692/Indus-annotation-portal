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

describe('local annotation store', () => {
  it('saves, updates and lists one answer per sample', async () => {
    const store = createLocalAnnotationStore(memoryStorage())
    const a = newAnnotation('S-1', ['k'], { userId: 'u1', name: 'Sidra' })
    await store.save(a)
    await store.save({ ...a, status: 'submitted' })
    const all = await store.listAll()
    expect(all).toHaveLength(1)
    expect(all[0].status).toBe('submitted')
  })

  it('refuses a sample that belongs to someone else', async () => {
    const store = createLocalAnnotationStore(memoryStorage())
    await store.save(newAnnotation('S-1', ['k'], { userId: 'u1', name: 'Sidra' }))
    const other = newAnnotation('S-1', ['k'], { userId: 'u2', name: 'Dr. Sabiha' })
    await expect(store.save(other)).rejects.toBeInstanceOf(TakenError)
  })
})
