import { describe, expect, it } from 'vitest'
import { createLocalAuth, localUserId } from './localAuth'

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

describe('localUserId', () => {
  it('is stable and ignores case and spacing', () => {
    expect(localUserId('Dr. Sabiha Anis')).toBe('local-dr-sabiha-anis')
    expect(localUserId('  dr sabiha   ANIS ')).toBe('local-dr-sabiha-anis')
  })
})

describe('local auth', () => {
  it('signs in, remembers the session and signs out', async () => {
    const auth = createLocalAuth(memoryStorage())
    expect(await auth.getSession()).toBeNull()
    const s = await auth.signIn({ kind: 'local', name: '  Sidra ', role: 'annotator' })
    expect(s).toEqual({ userId: 'local-sidra', name: 'Sidra', role: 'annotator' })
    expect(await auth.getSession()).toEqual(s)
    await auth.signOut()
    expect(await auth.getSession()).toBeNull()
  })

  it('rejects an empty name and corrupted storage', async () => {
    const storage = memoryStorage()
    const auth = createLocalAuth(storage)
    await expect(auth.signIn({ kind: 'local', name: ' ', role: 'admin' })).rejects.toThrow()
    storage.setItem('anap.session.v1', '{not json')
    expect(await auth.getSession()).toBeNull()
  })
})
