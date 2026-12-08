import type { AuthStore, Session, SignInInput } from './types'

const KEY = 'anap.session.v1'

/** Stable id from a display name, so the same name returns to the same answers. */
export function localUserId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `local-${slug || 'user'}`
}

function isSession(v: unknown): v is Session {
  if (!v || typeof v !== 'object') return false
  const s = v as Record<string, unknown>
  return typeof s.userId === 'string' && typeof s.name === 'string' && (s.role === 'annotator' || s.role === 'admin')
}

/** Local test mode: no passwords; the session lives in this browser only. */
export function createLocalAuth(storage: Storage = window.localStorage): AuthStore {
  return {
    mode: 'local',
    async getSession() {
      try {
        const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? 'null')
        return isSession(parsed) ? parsed : null
      } catch {
        return null
      }
    },
    async signIn(input: SignInInput) {
      if (input.kind !== 'local') throw new Error('Test mode signs in by name only.')
      const name = input.name.trim().replace(/\s+/g, ' ')
      if (name.length < 2) throw new Error('Please enter your name.')
      const session: Session = { userId: localUserId(name), name, role: input.role }
      storage.setItem(KEY, JSON.stringify(session))
      return session
    },
    async signOut() {
      storage.removeItem(KEY)
    },
  }
}
