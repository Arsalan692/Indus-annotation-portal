import { createContext, useContext } from 'react'
import type { AuthStore, Session, SignInInput } from '../store/types'

export interface SessionState {
  status: 'loading' | 'ready'
  session: Session | null
  mode: AuthStore['mode']
  signIn: (input: SignInInput) => Promise<Session>
  signOut: () => Promise<void>
}

export const SessionContext = createContext<SessionState | null>(null)

export function useSession(): SessionState {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}
