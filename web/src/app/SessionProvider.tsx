import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthStore, Session, SignInInput } from '../store/types'
import { SessionContext, type SessionState } from './session'

export function SessionProvider({ auth, children }: { auth: AuthStore; children: ReactNode }) {
  const [status, setStatus] = useState<SessionState['status']>('loading')
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    let alive = true
    auth
      .getSession()
      .catch(() => null)
      .then((s) => {
        if (!alive) return
        setSession(s)
        setStatus('ready')
      })
    // Signed out elsewhere, or the session expired: return to the sign-in page.
    const unsubscribe = auth.subscribe?.(() => setSession(null))
    return () => {
      alive = false
      unsubscribe?.()
    }
  }, [auth])

  const signIn = useCallback(
    async (input: SignInInput) => {
      const s = await auth.signIn(input)
      setSession(s)
      return s
    },
    [auth],
  )

  const signOut = useCallback(async () => {
    await auth.signOut()
    setSession(null)
  }, [auth])

  const value = useMemo<SessionState>(
    () => ({ status, session, mode: auth.mode, signIn, signOut }),
    [status, session, auth.mode, signIn, signOut],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
