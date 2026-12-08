import type { Annotation } from './annotation'

/**
 * Shared pool: each sample is labelled once, by one person.
 * A sample is free when nobody has an answer for it (draft or submitted).
 * Phase 5 adds server-side reservations so two people never open the same free sample at once.
 */
export function isFree(code: string, byCode: ReadonlyMap<string, Annotation>): boolean {
  return !byCode.has(code)
}

/** Who may change a sample: nobody has it yet, or it is theirs. */
export function canEdit(code: string, byCode: ReadonlyMap<string, Annotation>, userId: string): boolean {
  const a = byCode.get(code)
  return !a || a.annotatorId === userId
}

/**
 * The next free sample in the fixed order, starting after `after` (wrapping round),
 * skipping any codes in `exclude`. Null when nothing is free.
 */
export function nextFree(
  order: readonly string[],
  byCode: ReadonlyMap<string, Annotation>,
  after?: string,
  exclude: ReadonlySet<string> = new Set(),
): string | null {
  if (order.length === 0) return null
  const start = after ? order.indexOf(after) + 1 : 0
  for (let i = 0; i < order.length; i++) {
    const code = order[(start + i) % order.length]
    if (code !== after && !exclude.has(code) && isFree(code, byCode)) return code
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
  free: number
}

export function poolCounts(order: readonly string[], byCode: ReadonlyMap<string, Annotation>, userId: string): PoolCounts {
  let submitted = 0
  let submittedByMe = 0
  let inProgress = 0
  let myDrafts = 0
  let free = 0
  for (const code of order) {
    const a = byCode.get(code)
    if (!a) {
      free++
      continue
    }
    if (a.status === 'submitted') {
      submitted++
      if (a.annotatorId === userId) submittedByMe++
    } else {
      inProgress++
      if (a.annotatorId === userId) myDrafts++
    }
  }
  return { total: order.length, submitted, submittedByMe, inProgress, myDrafts, free }
}

/** Where "Continue" goes: your oldest unfinished draft first, else the next free sample. */
export function continueTarget(order: readonly string[], byCode: ReadonlyMap<string, Annotation>, userId: string): string | null {
  const draft = order.find((c) => {
    const a = byCode.get(c)
    return a?.status === 'draft' && a.annotatorId === userId
  })
  return draft ?? nextFree(order, byCode)
}

/** Your answers, most recently changed first. */
export function mine(byCode: ReadonlyMap<string, Annotation>, userId: string): Annotation[] {
  return [...byCode.values()].filter((a) => a.annotatorId === userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
