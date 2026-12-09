import type { Annotation } from './annotation'
import { isSameDay } from './time'

export interface AnnotatorProgress {
  id: string
  name: string
  submitted: number
  drafts: number
  borderline: number
  /** Finished samples with at least one image given its own answer. */
  withImageAnswers: number
  today: number
  last7Days: number
  /** Average time per finished sample, or null if none was timed. */
  avgSeconds: number | null
  lastActive: string | null
}

const WEEK_MS = 7 * 24 * 3600 * 1000

/**
 * Progress per annotator from the answers an admin can read. People given in `people` (the team)
 * are listed even with nothing done yet. Sorted by finished samples, then name.
 */
export function teamProgress(answers: Iterable<Annotation>, people: { id: string; name: string }[] = [], now = new Date()): AnnotatorProgress[] {
  const rows = new Map<string, AnnotatorProgress & { timedTotal: number; timedCount: number }>()
  const row = (id: string, name: string) => {
    let r = rows.get(id)
    if (!r) {
      r = { id, name, submitted: 0, drafts: 0, borderline: 0, withImageAnswers: 0, today: 0, last7Days: 0, avgSeconds: null, lastActive: null, timedTotal: 0, timedCount: 0 }
      rows.set(id, r)
    }
    return r
  }
  for (const p of people) row(p.id, p.name)
  for (const a of answers) {
    const r = row(a.annotatorId, a.annotatorName)
    if (!r.lastActive || a.updatedAt > r.lastActive) r.lastActive = a.updatedAt
    if (a.status === 'draft') {
      r.drafts += 1
      continue
    }
    r.submitted += 1
    if (a.data.confidence === 'borderline') r.borderline += 1
    if (Object.keys(a.data.imageAnswers ?? {}).length > 0) r.withImageAnswers += 1
    const at = a.submittedAt ?? a.updatedAt
    if (isSameDay(at, now)) r.today += 1
    if (now.getTime() - Date.parse(at) < WEEK_MS) r.last7Days += 1
    if (a.secondsSpent > 0) {
      r.timedTotal += a.secondsSpent
      r.timedCount += 1
    }
  }
  return [...rows.values()]
    .map(({ timedTotal, timedCount, ...r }) => ({ ...r, avgSeconds: timedCount ? timedTotal / timedCount : null }))
    .sort((x, y) => y.submitted - x.submitted || x.name.localeCompare(y.name))
}
