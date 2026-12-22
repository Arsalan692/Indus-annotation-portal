import {
  CATALOG_VERSION,
  COMPARTMENTS,
  GROUP_BY_ID,
  INTENSITIES,
  type Compartment,
  type ImageQuality,
  type Intensity,
  type Titer,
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

/** An image's own answer, for an image that looks different from the rest of its sample. */
export interface ImageAnswer {
  nuclear: CompartmentAnswer
  cytoplasmic: CompartmentAnswer
  mitotic: CompartmentAnswer
}

export interface AnnotationData {
  imageQuality: Record<string, ImageQuality>
  nuclear: CompartmentAnswer
  cytoplasmic: CompartmentAnswer
  mitotic: CompartmentAnswer
  /** Own answers by image key. Images not listed take the sample answer. Absent in older answers. */
  imageAnswers?: Record<string, ImageAnswer>
  confidence: Confidence | null
  /** Optional estimate for the whole sample; never required. Absent in older answers. */
  titer?: Titer | null
  /** What was typed when titer is 'other'. */
  titerOther?: string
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

// ---------- an image's own answer ----------

function copyAnswer(a: CompartmentAnswer): CompartmentAnswer {
  return { status: a.status, findings: a.findings.map((f) => ({ ...f })) }
}

export function hasOwnAnswer(data: AnnotationData, key: string): boolean {
  return !!data.imageAnswers?.[key]
}

/** Image keys in image order that have their own answer. */
export function ownAnswerKeys(data: AnnotationData): string[] {
  const own = data.imageAnswers ?? {}
  return Object.keys(data.imageQuality).filter((k) => own[k])
}

/** An image may have its own answer when its sample has 2 or more images and it is not Unusable. */
export function canHaveOwnAnswer(data: AnnotationData, key: string): boolean {
  return Object.keys(data.imageQuality).length > 1 && data.imageQuality[key] !== 'unusable'
}

/** Starts an image's own answer as a copy of the sample answer, so only what differs needs changing. */
export function startOwnAnswer(data: AnnotationData, key: string): AnnotationData {
  if (hasOwnAnswer(data, key)) return data
  const own: ImageAnswer = { nuclear: copyAnswer(data.nuclear), cytoplasmic: copyAnswer(data.cytoplasmic), mitotic: copyAnswer(data.mitotic) }
  return { ...data, imageAnswers: { ...data.imageAnswers, [key]: own } }
}

export function removeOwnAnswer(data: AnnotationData, key: string): AnnotationData {
  if (!hasOwnAnswer(data, key)) return data
  const rest = { ...data.imageAnswers }
  delete rest[key]
  return { ...data, imageAnswers: rest }
}

/** True when the image's own answer says something other than the sample answer. */
export function ownAnswerDiffers(data: AnnotationData, key: string): boolean {
  const own = data.imageAnswers?.[key]
  if (!own) return false
  return COMPARTMENTS.some(({ id }) => compartmentText(own[id]) !== compartmentText(data[id]))
}

/** Image quality; marking an image Unusable also drops its own answer. */
export function setImageQuality(data: AnnotationData, key: string, q: ImageQuality): AnnotationData {
  const next = { ...data, imageQuality: { ...data.imageQuality, [key]: q } }
  return q === 'unusable' ? removeOwnAnswer(next, key) : next
}

/**
 * The answer being edited: the sample's (key null) or one image's own answer, presented as a whole
 * AnnotationData so the same edit functions and screens work for both.
 */
export function scopedData(data: AnnotationData, key: string | null): AnnotationData {
  const own = key ? data.imageAnswers?.[key] : undefined
  return own ? { ...data, nuclear: own.nuclear, cytoplasmic: own.cytoplasmic, mitotic: own.mitotic } : data
}

/** Writes an edited scoped view back: compartments to the image's own answer, everything else to the sample. */
export function applyScoped(data: AnnotationData, key: string | null, edited: AnnotationData): AnnotationData {
  if (!key || !data.imageAnswers?.[key]) return edited
  const own: ImageAnswer = { nuclear: edited.nuclear, cytoplasmic: edited.cytoplasmic, mitotic: edited.mitotic }
  return {
    ...edited,
    nuclear: data.nuclear,
    cytoplasmic: data.cytoplasmic,
    mitotic: data.mitotic,
    imageAnswers: { ...data.imageAnswers, [key]: own },
  }
}

/** The answer that applies to an image: its own if it has one, otherwise the sample's. */
export function answerForImage(data: AnnotationData, key: string): ImageAnswer {
  return data.imageAnswers?.[key] ?? { nuclear: data.nuclear, cytoplasmic: data.cytoplasmic, mitotic: data.mitotic }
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
  /** Set when the problem is in an image's own answer (its image key). */
  image?: string
}

function compartmentIssues(a: ImageAnswer, prefix: string, image?: string): Issue[] {
  const issues: Issue[] = []
  const add = (target: Compartment, message: string) => issues.push(image ? { target, message: prefix + message, image } : { target, message })
  for (const { id, label } of COMPARTMENTS) {
    const c = a[id]
    if (c.status === null) {
      add(id, `${label}: choose Negative or Positive.`)
      continue
    }
    if (c.status !== 'positive') continue
    if (c.findings.length === 0) {
      add(id, `${label}: tick at least one pattern, or choose Negative.`)
      continue
    }
    for (const f of c.findings) {
      const name = GROUP_BY_ID[f.group]?.label ?? f.group
      if (!f.intensity) add(id, `${label}: choose an intensity for ${name}.`)
      if (GROUP_BY_ID[f.group]?.other && !f.note?.trim()) add(id, `${label}: describe the “Other” pattern in a few words.`)
    }
  }
  return issues
}

/** What still blocks "Save & next": the sample answer first, then each image's own answer. Empty list = ready. */
export function validate(data: AnnotationData): Issue[] {
  if (allImagesUnusable(data)) return []
  const issues = compartmentIssues(data, '')
  const keys = Object.keys(data.imageQuality)
  for (const key of ownAnswerKeys(data)) {
    if (data.imageQuality[key] === 'unusable') continue
    issues.push(...compartmentIssues(data.imageAnswers![key], `Image ${keys.indexOf(key) + 1}, `, key))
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

/** The estimated titer as text, or '' when none was given (including "Other" left blank). */
export function titerText(data: AnnotationData): string {
  if (!data.titer) return ''
  return data.titer === 'other' ? (data.titerOther ?? '').trim() : data.titer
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
    const ob = before.imageAnswers?.[k]
    const oa = after.imageAnswers?.[k]
    if (ob && !oa) lines.push(`Image ${i}: own answer removed`)
    else if (!ob && oa) lines.push(`Image ${i}: own answer added (${COMPARTMENTS.map(({ id, label }) => `${label} ${compartmentText(oa[id])}`).join('; ')})`)
    else if (ob && oa) {
      for (const { id, label } of COMPARTMENTS) {
        const tb = compartmentText(ob[id])
        const ta = compartmentText(oa[id])
        if (tb !== ta) lines.push(`Image ${i} ${label.toLowerCase()}: ${tb} → ${ta}`)
      }
    }
  }
  if (before.confidence !== after.confidence) {
    lines.push(`Confidence: ${CONFIDENCE_LABEL[before.confidence ?? ''] ?? '—'} → ${CONFIDENCE_LABEL[after.confidence ?? ''] ?? '—'}`)
  }
  const tb = titerText(before)
  const ta = titerText(after)
  if (tb !== ta) lines.push(`Estimated titer: ${tb || 'not given'} → ${ta || 'not given'}`)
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
