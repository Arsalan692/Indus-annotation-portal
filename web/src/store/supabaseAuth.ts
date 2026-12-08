import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthStore, Role, Session, SignInInput } from './types'

interface ProfileRow {
  id: string
  display_name: string
  role: Role
  active: boolean
}

async function loadProfile(client: SupabaseClient, id: string): Promise<ProfileRow | null> {
  const { data, error } = await client.from('profiles').select('id, display_name, role, active').eq('id', id).maybeSingle()
  if (error) throw new Error('Your account details could not be loaded. Check the connection and try again.')
  return data as ProfileRow | null
}

function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Email or password is not right.'
  if (/email not confirmed/i.test(message)) return 'This account’s email is not confirmed yet. Ask an admin.'
  if (/fetch|network/i.test(message)) return 'Can’t reach the server. Check the internet connection.'
  return message
}

/** Email and password sign-in. Accounts are created and activated by admins; inactive accounts cannot enter. */
export function createSupabaseAuth(client: SupabaseClient): AuthStore {
  return {
    mode: 'supabase',

    async getSession() {
      const { data } = await client.auth.getSession()
      const user = data.session?.user
      if (!user) return null
      const p = await loadProfile(client, user.id).catch(() => null)
      if (!p?.active) return null
      return { userId: p.id, name: p.display_name, role: p.role, email: user.email ?? undefined } satisfies Session
    },

    async signIn(input: SignInInput) {
      if (input.kind !== 'password') throw new Error('Sign in with your email and password.')
      const email = input.email.trim()
      if (!email || !input.password) throw new Error('Enter your email and password.')
      const { data, error } = await client.auth.signInWithPassword({ email, password: input.password })
      if (error || !data.user) throw new Error(friendlyAuthError(error?.message ?? 'Sign-in failed.'))
      const p = await loadProfile(client, data.user.id)
      if (!p) {
        await client.auth.signOut()
        throw new Error('Your account isn’t set up yet. Ask an admin.')
      }
      if (!p.active) {
        await client.auth.signOut()
        throw new Error('Your account is waiting for an admin to approve it. You can sign in once it’s approved.')
      }
      return { userId: p.id, name: p.display_name, role: p.role, email: data.user.email ?? undefined }
    },

    async signOut() {
      await client.auth.signOut()
    },

    async signUp({ name, email, password }) {
      const cleanName = name.trim().replace(/\s+/g, ' ')
      if (cleanName.length < 2) throw new Error('Enter your name as colleagues know it.')
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error('Enter a valid email address.')
      if (password.length < 8) throw new Error('Use a password of at least 8 characters.')
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: cleanName } },
      })
      if (error) {
        if (/registered|exists/i.test(error.message)) throw new Error('An account with this email already exists. Sign in instead.')
        if (/password/i.test(error.message)) throw new Error(error.message)
        throw new Error(friendlyAuthError(error.message))
      }
      // The new account can't do anything until approved; don't leave it half signed in.
      if (data.session) await client.auth.signOut()
    },

    subscribe(onSignedOut) {
      // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock the client.
      const { data } = client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') onSignedOut()
      })
      return () => data.subscription.unsubscribe()
    },
  }
}
