export type Role = 'annotator' | 'admin'

export interface Session {
  userId: string
  name: string
  role: Role
  email?: string
}

export type SignInInput =
  | { kind: 'local'; name: string; role: Role }
  | { kind: 'password'; email: string; password: string }

/**
 * Sign-in and session. Two implementations share this interface:
 * the local test store (this phase) and Supabase (Phase 5). Screens only use this interface.
 */
export interface AuthStore {
  mode: 'local' | 'supabase'
  getSession(): Promise<Session | null>
  signIn(input: SignInInput): Promise<Session>
  signOut(): Promise<void>
}
