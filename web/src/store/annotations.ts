import type { Annotation, AnnotationData } from '../lib/annotation'
import { entryFromAnnotation, type PoolEntry } from '../lib/pool'

/** Raised when a sample already belongs to someone else (each sample is labelled once). */
export class TakenError extends Error {
  constructor(public readonly by: string) {
    super(`This sample is already being labelled by ${by}.`)
    this.name = 'TakenError'
  }
}

/** One change to a submitted sample, recorded by the database. */
export interface HistoryEntry {
  id: number
  sampleCode: string
  changedBy: string | null
  changedByName: string
  changedAt: string
  oldData: AnnotationData
  newData: AnnotationData
}

/**
 * Answers storage. The local test store (below) and Supabase share this interface.
 * One answer per sample.
 */
export interface AnnotationStore {
  /** Which samples are taken, and by whom (no answers). Everyone can see this. */
  listPool(): Promise<PoolEntry[]>
  /** The answers this user may read: their own, or everyone's for admins. */
  listAnswers(): Promise<Annotation[]>
  /** Create or update. Rejects with TakenError if the sample belongs to someone else. */
  save(a: Annotation, editor: { userId: string; name: string }): Promise<Annotation>
  /** Hold a free sample while it's open. False if someone else has it. */
  reserve(code: string): Promise<boolean>
  release(code: string): Promise<void>
  /** Release while the page is closing (must not wait). Optional; reservations also expire on their own. */
  releaseOnExit?(code: string): void
  /** Changes made after submission, newest first (admins). */
  history(code: string): Promise<HistoryEntry[]>
}

const KEY = 'anap.annotations.v1'
const HISTORY_KEY = 'anap.history.v1'

function read<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const v: unknown = JSON.parse(storage.getItem(key) ?? 'null')
    return (v ?? fallback) as T
  } catch {
    return fallback
  }
}

/**
 * Test mode: answers live in this browser's localStorage, shared by everyone who signs in on it,
 * which is enough to try the shared pool with two names. Mirrors the database's rules: a submitted
 * sample stays submitted, ownership never changes, and edits after submission are kept as history.
 */
export function createLocalAnnotationStore(storage: Storage = window.localStorage): AnnotationStore {
  return {
    async listPool() {
      return Object.values(read<Record<string, Annotation>>(storage, KEY, {})).map(entryFromAnnotation)
    },
    async listAnswers() {
      return Object.values(read<Record<string, Annotation>>(storage, KEY, {}))
    },
    async save(a, editor) {
      const all = read<Record<string, Annotation>>(storage, KEY, {})
      const existing = all[a.sampleCode]
      const now = new Date().toISOString()
      let saved: Annotation
      if (!existing) {
        saved = { ...a, createdAt: now, updatedAt: now, submittedAt: a.status === 'submitted' ? now : null }
      } else {
        if (existing.annotatorId !== a.annotatorId) throw new TakenError(existing.annotatorName)
        const wasSubmitted = existing.status === 'submitted'
        saved = {
          ...a,
          annotatorId: existing.annotatorId,
          annotatorName: existing.annotatorName,
          createdAt: existing.createdAt,
          status: wasSubmitted ? 'submitted' : a.status,
          submittedAt: wasSubmitted ? existing.submittedAt : a.status === 'submitted' ? now : null,
          updatedAt: now,
        }
        if (wasSubmitted && JSON.stringify(existing.data) !== JSON.stringify(saved.data)) {
          const history = read<HistoryEntry[]>(storage, HISTORY_KEY, [])
          history.push({
            id: history.length + 1,
            sampleCode: a.sampleCode,
            changedBy: editor.userId,
            changedByName: editor.name,
            changedAt: now,
            oldData: existing.data,
            newData: saved.data,
          })
          storage.setItem(HISTORY_KEY, JSON.stringify(history))
        }
      }
      all[a.sampleCode] = saved
      storage.setItem(KEY, JSON.stringify(all))
      return saved
    },
    async reserve() {
      return true
    },
    async release() {},
    async history(code) {
      return read<HistoryEntry[]>(storage, HISTORY_KEY, [])
        .filter((h) => h.sampleCode === code)
        .sort((x, y) => y.changedAt.localeCompare(x.changedAt) || y.id - x.id)
    },
  }
}
