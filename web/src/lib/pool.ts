import type { Annotation } from './annotation'

/**
 * Shared pool: each sample is labelled once, by one person.
 * A pool entry says a sample is taken: it has an answer (draft or submitted) and/or someone has it
 * reserved because they opened it. Entries carry who, never the answer itself, so they can be shown
 * to everyone (the database's pool_state()).
 */
export interface PoolEntry {
  sampleCode: string
  /** null: only reserved, nobody has saved anything yet. */
  status: Annotation['status'] | null
  annotatorId: string | null
  annotatorName: string | null
  updatedAt: string | null
  reservedBy: string | null
  reservedByName: string | null
  reservedUntil: string | null
}

export type Pool = ReadonlyMap<string, PoolEntry>

export function entryFromAnnotation(a: Annotation): PoolEntry {
  return {
    sampleCode: a.sampleCode,
    status: a.status,
    annotatorId: a.annotatorId,
    annotatorName: a.annotatorName,
    updatedAt: a.updatedAt,
    reservedBy: null,
    reservedByName: null,
    reservedUntil: null,
  }
}

/** Pool entries, with any answers this user can read laid over them (answers are the freshest). */
export function mergePool(entries: Iterable<PoolEntry>, answers: Iterable<Annotation>): Map<string, PoolEntry> {
  const map = new Map<string, PoolEntry>()
  for (const e of entries) map.set(e.sampleCode, e)
  for (const a of answers) {
    const prev = map.get(a.sampleCode)
    map.set(a.sampleCode, {
      ...entryFromAnnotation(a),
      reservedBy: prev?.reservedBy ?? null,
      reservedByName: prev?.reservedByName ?? null,
      reservedUntil: prev?.reservedUntil ?? null,
    })
  }
  return map
}

function reservedByOther(e: PoolEntry, userId: string, now: number): boolean {
  return !!e.reservedBy && e.reservedBy !== userId && !!e.reservedUntil && Date.parse(e.reservedUntil) > now
}

/** Free for this user: nobody has answered it, and nobody else holds a live reservation. */
export function isFree(code: string, pool: Pool, userId: string, now: number = Date.now()): boolean {
  const e = pool.get(code)
  if (!e) return true
  if (e.status !== null) return false
  return !reservedByOther(e, userId, now)
}

/** Who may change a sample: free samples, your own answers, and (for admins) anyone's answer. */
export function canEdit(code: string, pool: Pool, userId: string, isAdmin = false, now: number = Date.now()): boolean {
  const e = pool.get(code)
  if (!e || e.status === null) return isFree(code, pool, userId, now)
  return isAdmin || e.annotatorId === userId
}

/** Someone else is working on it or has finished it (shown as "taken" to annotators). */
export function takenBy(code: string, pool: Pool, userId: string, now: number = Date.now()): { name: string; finished: boolean } | null {
  const e = pool.get(code)
  if (!e) return null
  if (e.status !== null && e.annotatorId !== userId) return { name: e.annotatorName || 'a colleague', finished: e.status === 'submitted' }
  if (e.status === null && reservedByOther(e, userId, now)) return { name: e.reservedByName || 'a colleague', finished: false }
  return null
}

/**
 * The next free sample in the fixed order, starting after `after` (wrapping round),
 * skipping any codes in `exclude`. Null when nothing is free.
 */
export function nextFree(
  order: readonly string[],
  pool: Pool,
  userId: string,
  after?: string,
  exclude: ReadonlySet<string> = new Set(),
  now: number = Date.now(),
): string | null {
  if (order.length === 0) return null
  const start = after ? order.indexOf(after) + 1 : 0
  for (let i = 0; i < order.length; i++) {
    const code = order[(start + i) % order.length]
    if (code !== after && !exclude.has(code) && isFree(code, pool, userId, now)) return code
  }
  return null
}

export interface PoolCounts {
  total: number
  /** Submitted by anyone. */
  submitted: number
  submittedByMe: number
  /** Started but not submitted, by anyone. */
  inProgress: number
  myDrafts: number
  /** Nobody has saved anything yet (reservations don't count as progress). */
  free: number
}

export function poolCounts(order: readonly string[], pool: Pool, userId: string): PoolCounts {
  let submitted = 0
  let submittedByMe = 0
  let inProgress = 0
  let myDrafts = 0
  let free = 0
  for (const code of order) {
    const e = pool.get(code)
    if (!e || e.status === null) {
      free++
      continue
    }
    if (e.status === 'submitted') {
      submitted++
      if (e.annotatorId === userId) submittedByMe++
    } else {
      inProgress++
      if (e.annotatorId === userId) myDrafts++
    }
  }
  return { total: order.length, submitted, submittedByMe, inProgress, myDrafts, free }
}

/** Where "Continue" goes: your oldest unfinished draft first, else the next free sample. */
export function continueTarget(order: readonly string[], pool: Pool, userId: string): string | null {
  const draft = order.find((c) => {
    const e = pool.get(c)
    return e?.status === 'draft' && e.annotatorId === userId
  })
  return draft ?? nextFree(order, pool, userId)
}

/** Your answers, most recently changed first. */
export function mine(answers: ReadonlyMap<string, Annotation>, userId: string): Annotation[] {
  return [...answers.values()].filter((a) => a.annotatorId === userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
