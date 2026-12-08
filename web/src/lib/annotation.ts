import {
  CATALOG_VERSION,
  COMPARTMENTS,
  GROUP_BY_ID,
  INTENSITIES,
  type Compartment,
  type ImageQuality,
  type Intensity,
} from '../config/patterns'

export type CompartmentStatus = 'negative' | 'positive' | 'not_assessable'
export type Confidence = 'confident' | 'borderline'

export interface Finding {
  group: string
  /** Finer AC code, or null when the annotator only picked the group. */
  code: string | null
  intensity: Intensity | null
  /** Only for "Other / unclassified". */
  note?: string
}

export interface CompartmentAnswer {
  status: CompartmentStatus | null
  findings: Finding[]
}

export interface AnnotationData {
  imageQuality: Record<string, ImageQuality>
  nuclear: CompartmentAnswer
  cytoplasmic: CompartmentAnswer
  mitotic: CompartmentAnswer
  confidence: Confidence | null
  note: string
}

export interface Annotation {
  sampleCode: string
  annotatorId: string
  annotatorName: string
  status: 'draft' | 'submitted'
  data: AnnotationData
  catalogVersion: string
  createdAt: string
  updatedAt: string
  submittedAt: string | null
  secondsSpent: number
}

export function emptyAnswer(): CompartmentAnswer {
  return { status: null, findings: [] }
}

/** A fresh sample: every image starts as "Good" (annotators only flag problems); nothing else is pre-filled. */
export function emptyData(imageKeys: string[]): AnnotationData {
  return {
    imageQuality: Object.fromEntries(imageKeys.map((k) => [k, 'good' as ImageQuality])),
    nuclear: emptyAnswer(),
    cytoplasmic: emptyAnswer(),
    mitotic: emptyAnswer(),
    confidence: null,
    note: '',
  }
}

export function newAnnotation(sampleCode: string, imageKeys: string[], who: { userId: string; name: string }, now = new Date()): Annotation {
  const t = now.toISOString()
  return {
    sampleCode,
    annotatorId: who.userId,
    annotatorName: who.name,
    status: 'draft',
    data: emptyData(imageKeys),
    catalogVersion: CATALOG_VERSION,
    createdAt: t,
    updatedAt: t,
    submittedAt: null,
    secondsSpent: 0,
  }
}

// ---------- edits (pure; return new objects) ----------

export function setStatus(data: AnnotationData, c: Compartment, status: CompartmentStatus): AnnotationData {
  const prev = data[c]
  // Findings are kept while switching, so a mis-click on Negative doesn't lose ticked patterns;
  // they are only used (and exported) when the status is Positive.
  return { ...data, [c]: { ...prev, status } }
}

export function toggleGroup(data: AnnotationData, c: Compartment, groupId: string): AnnotationData {
  const prev = data[c]
  const has = prev.findings.some((f) => f.group === groupId)
  const group = GROUP_BY_ID[groupId]
  const findings = has
    ? prev.findings.filter((f) => f.group !== groupId)
    : [...prev.findings, { group: groupId, code: group && group.options.length === 1 ? group.options[0].code : null, intensity: null }]
  return { ...data, [c]: { status: 'positive', findings } }
}

export function updateFinding(data: AnnotationData, c: Compartment, groupId: string, patch: Partial<Omit<Finding, 'group'>>): AnnotationData {
  const prev = data[c]
  return {
    ...data,
    [c]: { ...prev, findings: prev.findings.map((f) => (f.group === groupId ? { ...f, ...patch } : f)) },
  }
}

export function setAllNegative(data: AnnotationData): AnnotationData {
  return {
    ...data,
    nuclear: { ...data.nuclear, status: 'negative' },
    cytoplasmic: { ...data.cytoplasmic, status: 'negative' },
    mitotic: { ...data.mitotic, status: 'negative' },
  }
}

/** Findings that count: only when the compartment is Positive. */
export function activeFindings(a: CompartmentAnswer): Finding[] {
  return a.status === 'positive' ? a.findings : []
}

export function allImagesUnusable(data: AnnotationData): boolean {
  const q = Object.values(data.imageQuality)
  return q.length > 0 && q.every((v) => v === 'unusable')
}

// ---------- checks ----------

export type IssueTarget = Compartment | 'confidence'

export interface Issue {
  target: IssueTarget
  message: string
}

/** What still blocks "Save & next". Empty list = ready. */
export function validate(data: AnnotationData): Issue[] {
  if (allImagesUnusable(data)) return []
  const issues: Issue[] = []
  for (const { id, label } of COMPARTMENTS) {
    const a = data[id]
    if (a.status === null) {
      issues.push({ target: id, message: `${label}: choose Negative or Positive.` })
      continue
    }
    if (a.status !== 'positive') continue
    if (a.findings.length === 0) {
      issues.push({ target: id, message: `${label}: tick at least one pattern, or choose Negative.` })
      continue
    }
    for (const f of a.findings) {
      const name = GROUP_BY_ID[f.group]?.label ?? f.group
      if (!f.intensity) issues.push({ target: id, message: `${label}: choose an intensity for ${name}.` })
      if (GROUP_BY_ID[f.group]?.other && !f.note?.trim()) {
        issues.push({ target: id, message: `${label}: describe the “Other” pattern in a few words.` })
      }
    }
  }
  if (!data.confidence) issues.push({ target: 'confidence', message: 'Choose Confident or Borderline.' })
  return issues
}

// ---------- results ----------

const RANK: Record<Intensity, number> = { '1+': 1, '2+': 2, '3+': 3 }

export function strongest(findings: Finding[]): Intensity | null {
  let best: Intensity | null = null
  for (const f of findings) if (f.intensity && (!best || RANK[f.intensity] > RANK[best])) best = f.intensity
  return best
}

export interface AnaResult {
  result: 'Positive' | 'Negative' | 'Not assessable' | 'Incomplete'
  grade: string | null
}

/** ANA result from the nuclear row only (Indus rule: cytoplasmic staining alone is reported ANA negative). */
export function anaResult(data: AnnotationData): AnaResult {
  if (allImagesUnusable(data)) return { result: 'Not assessable', grade: null }
  const n = data.nuclear
  if (n.status === 'negative') return { result: 'Negative', grade: null }
  if (n.status === 'positive' && n.findings.length > 0) {
    const s = strongest(n.findings)
    if (!s) return { result: 'Incomplete', grade: null }
    const info = INTENSITIES.find((i) => i.value === s)!
    return { result: 'Positive', grade: `${info.label} ${info.grade}` }
  }
  return { result: 'Incomplete', grade: null }
}

export function findingText(f: Finding): string {
  const group = GROUP_BY_ID[f.group]
  const name = group?.label ?? f.group
  const code = f.code ?? group?.codes ?? ''
  const finer = f.code && group && group.options.length > 1 ? group.options.find((o) => o.code === f.code)?.label : null
  const label = finer ? `${name} (${finer}, ${code})` : `${name} (${code})`
  const intensity = f.intensity ? ` ${INTENSITIES.find((i) => i.value === f.intensity)!.label}` : ''
  const note = f.note?.trim() ? ` “${f.note.trim()}”` : ''
  return `${label}${intensity}${note}`
}

/** What changed between two versions of an answer, in plain words (for the change history). */
export function describeChanges(before: AnnotationData, after: AnnotationData): string[] {
  const lines: string[] = []
  for (const { id, label } of COMPARTMENTS) {
    const b = compartmentText(before[id])
    const a = compartmentText(after[id])
    if (b !== a) lines.push(`${label}: ${b} → ${a}`)
  }
  const keys = new Set([...Object.keys(before.imageQuality ?? {}), ...Object.keys(after.imageQuality ?? {})])
  let i = 0
  for (const k of keys) {
    i++
    const b = before.imageQuality?.[k] ?? 'good'
    const a = after.imageQuality?.[k] ?? 'good'
    if (b !== a) lines.push(`Image ${i} quality: ${QUALITY_LABEL[b] ?? b} → ${QUALITY_LABEL[a] ?? a}`)
  }
  if (before.confidence !== after.confidence) {
    lines.push(`Confidence: ${CONFIDENCE_LABEL[before.confidence ?? ''] ?? '—'} → ${CONFIDENCE_LABEL[after.confidence ?? ''] ?? '—'}`)
  }
  if ((before.note ?? '').trim() !== (after.note ?? '').trim()) lines.push('Note changed')
  return lines
}

const QUALITY_LABEL: Record<string, string> = {
  good: 'Good',
  blurry: 'Blurry',
  exposure: 'Too bright / too dark',
  few_cells: 'Too few cells',
  unusable: 'Unusable',
}
const CONFIDENCE_LABEL: Record<string, string> = { confident: 'Confident', borderline: 'Borderline' }

export function compartmentText(a: CompartmentAnswer): string {
  if (a.status === null) return '—'
  if (a.status === 'negative') return 'Negative'
  if (a.status === 'not_assessable') return 'Can’t assess'
  return a.findings.length ? a.findings.map(findingText).join('; ') : 'Positive (no pattern ticked)'
}
