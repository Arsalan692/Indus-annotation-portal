import type { Annotation } from '../lib/annotation'

/** Raised when a sample already belongs to someone else (each sample is labelled once). */
export class TakenError extends Error {
  constructor(public readonly by: string) {
    super(`This sample is already being labelled by ${by}.`)
    this.name = 'TakenError'
  }
}

/**
 * Answers storage. The local test store (below) and Supabase (Phase 5) share this interface.
 * One answer per sample.
 */
export interface AnnotationStore {
  listAll(): Promise<Annotation[]>
  /** Create or update; rejects with TakenError if another person owns the sample. */
  save(a: Annotation): Promise<Annotation>
}

const KEY = 'anap.annotations.v1'

function read(storage: Storage): Record<string, Annotation> {
  try {
    const v: unknown = JSON.parse(storage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? (v as Record<string, Annotation>) : {}
  } catch {
    return {}
  }
}

/**
 * Test mode: answers live in this browser's localStorage, shared by everyone who signs in on it,
 * which is enough to try the shared pool with two names. Not for real use.
 */
export function createLocalAnnotationStore(storage: Storage = window.localStorage): AnnotationStore {
  return {
    async listAll() {
      return Object.values(read(storage))
    },
    async save(a) {
      const all = read(storage)
      const existing = all[a.sampleCode]
      if (existing && existing.annotatorId !== a.annotatorId) throw new TakenError(existing.annotatorName)
      const saved: Annotation = { ...a, updatedAt: new Date().toISOString() }
      all[a.sampleCode] = saved
      storage.setItem(KEY, JSON.stringify(all))
      return saved
    },
  }
}
