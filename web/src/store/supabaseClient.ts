import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const READ_TIMEOUT_MS = 15_000

/**
 * Loading requests get a time limit and one more try, so a connection that stalls does not leave
 * the page loading for ever. Requests that change something are sent once, untouched.
 */
export async function fetchWithRetry(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input)
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  if (method !== 'GET' && !url.includes('/rpc/pool_state')) return fetch(input, init)
  const once = () => {
    const limit = AbortSignal.timeout(READ_TIMEOUT_MS)
    return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit })
  }
  try {
    return await once()
  } catch (e) {
    if (init?.signal?.aborted) throw e
    return once()
  }
}

let client: SupabaseClient | null = null

/** One shared client. Uses the project URL and the public (publishable) key from web/.env.local. */
export function supabase(): SupabaseClient {
  if (client) return client
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key) throw new Error('Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).')
  client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'anap.auth' },
    global: { fetch: fetchWithRetry },
  })
  return client
}
