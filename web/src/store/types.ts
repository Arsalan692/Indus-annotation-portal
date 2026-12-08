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
 * the local test store and Supabase. Screens only use this interface.
 */
export interface AuthStore {
  mode: 'local' | 'supabase'
  getSession(): Promise<Session | null>
  signIn(input: SignInInput): Promise<Session>
  signOut(): Promise<void>
  /** Called when the session ends elsewhere (expired, signed out in another tab). Returns an unsubscribe. */
  subscribe?(onSignedOut: () => void): () => void
  /** Self sign-up (shared database only). The new account waits for an admin's approval. */
  signUp?(input: { name: string; email: string; password: string }): Promise<void>
}

export interface TeamMember {
  id: string
  name: string
  email: string
  role: Role
  active: boolean
  createdAt: string
}

/** Admins: everyone with an account, and approving or removing access. */
export interface TeamStore {
  list(): Promise<TeamMember[]>
  setActive(id: string, active: boolean): Promise<void>
}
