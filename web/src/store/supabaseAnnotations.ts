import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Annotation, AnnotationData } from '../lib/annotation'
import type { PoolEntry } from '../lib/pool'
import { TakenError, type AnnotationStore, type HistoryEntry } from './annotations'

interface AnnotationRow {
  sample_code: string
  annotator_id: string
  annotator_name: string
  status: Annotation['status']
  data: AnnotationData
  catalog_version: string
  seconds_spent: number
  created_at: string
  updated_at: string
  submitted_at: string | null
}

interface PoolRow {
  sample_code: string
  status: Annotation['status'] | null
  annotator_id: string | null
  annotator_name: string | null
  updated_at: string | null
  reserved_by: string | null
  reserved_by_name: string | null
  reserved_until: string | null
}

interface HistoryRow {
  id: number
  sample_code: string
  changed_by: string | null
  changed_by_name: string
  changed_at: string
  old_data: AnnotationData
  new_data: AnnotationData
}

const fromRow = (r: AnnotationRow): Annotation => ({
  sampleCode: r.sample_code,
  annotatorId: r.annotator_id,
  annotatorName: r.annotator_name,
  status: r.status,
  data: r.data,
  catalogVersion: r.catalog_version,
  secondsSpent: r.seconds_spent,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  submittedAt: r.submitted_at,
})

/** "Already taken" errors from the database: duplicate sample, someone else's reservation, or not allowed. */
function isTaken(e: PostgrestError): boolean {
  return e.code === '23505' || e.code === '42501' || (e.code === 'P0001' && /reserved/i.test(e.message))
}

function failure(e: PostgrestError, what: string): Error {
  if (/fetch|network/i.test(e.message)) return new Error(`Can’t reach the server, so ${what} didn’t work. Check the connection.`)
  return new Error(`${what[0].toUpperCase()}${what.slice(1)} failed: ${e.message}`)
}

const PAGE = 1000

/** Answers in the Supabase database. Who may see and change what is enforced by the database itself. */
export function createSupabaseAnnotationStore(client: SupabaseClient): AnnotationStore {
  // The page may be closing when a reservation has to be released, with no time to ask Supabase for
  // the session. Keep the current access token at hand for that one request.
  let accessToken: string | null = null
  void client.auth.getSession().then(({ data }) => {
    accessToken = data.session?.access_token ?? null
  })
  client.auth.onAuthStateChange((_event, session) => {
    accessToken = session?.access_token ?? null
  })
  const url = import.meta.env.VITE_SUPABASE_URL as string
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

  return {
    async listPool() {
      const { data, error } = await client.rpc('pool_state')
      if (error) throw failure(error, 'loading the team’s progress')
      return ((data ?? []) as PoolRow[]).map((r) => ({
        sampleCode: r.sample_code,
        status: r.status,
        annotatorId: r.annotator_id,
        annotatorName: r.annotator_name,
        updatedAt: r.updated_at,
        reservedBy: r.reserved_by,
        reservedByName: r.reserved_by_name,
        reservedUntil: r.reserved_until,
      })) satisfies PoolEntry[]
    },

    async listAnswers() {
      const out: Annotation[] = []
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await client
          .from('annotations')
          .select('*')
          .order('sample_code')
          .range(from, from + PAGE - 1)
        if (error) throw failure(error, 'loading your answers')
        out.push(...(data as AnnotationRow[]).map(fromRow))
        if (!data || data.length < PAGE) break
      }
      return out
    },

    async save(a) {
      // The database fills in names, times and ownership, keeps a submitted sample submitted,
      // and records edits made after submission in the history.
      const fields = {
        annotator_id: a.annotatorId,
        status: a.status,
        data: a.data,
        catalog_version: a.catalogVersion,
        seconds_spent: Math.max(0, Math.round(a.secondsSpent)),
      }
      const updated = await client.from('annotations').update(fields).eq('sample_code', a.sampleCode).select().maybeSingle()
      if (updated.error) throw isTaken(updated.error) ? new TakenError('a colleague') : failure(updated.error, 'saving')
      if (updated.data) return fromRow(updated.data as AnnotationRow)

      const inserted = await client.from('annotations').insert({ sample_code: a.sampleCode, ...fields }).select().single()
      if (inserted.error) throw isTaken(inserted.error) ? new TakenError('a colleague') : failure(inserted.error, 'saving')
      return fromRow(inserted.data as AnnotationRow)
    },

    async reserve(code) {
      const { data, error } = await client.rpc('reserve_sample', { p_code: code })
      if (error) throw failure(error, 'reserving the sample')
      return data === true
    },

    async release(code) {
      await client.rpc('release_sample', { p_code: code })
    },

    releaseOnExit(code) {
      if (!accessToken) return
      // keepalive lets the request finish after the tab has closed.
      void fetch(`${url}/rest/v1/rpc/release_sample`, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: key, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_code: code }),
      }).catch(() => undefined)
    },

    async history(code) {
      const { data, error } = await client
        .from('annotation_history')
        .select('*')
        .eq('sample_code', code)
        .order('changed_at', { ascending: false })
      if (error) throw failure(error, 'loading the history')
      return ((data ?? []) as HistoryRow[]).map(
        (r): HistoryEntry => ({
          id: r.id,
          sampleCode: r.sample_code,
          changedBy: r.changed_by,
          changedByName: r.changed_by_name,
          changedAt: r.changed_at,
          oldData: r.old_data,
          newData: r.new_data,
        }),
      )
    },
  }
}
