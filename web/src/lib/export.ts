/**
 * Data export for admins: one row per sample, one row per image, and the full answers as JSON.
 * Contains only random sample codes and image keys, never AIDA numbers, names or labels; the
 * laptop-only scripts/join_export.py adds those for analysis.
 */

import { CATALOG_VERSION, COMPARTMENTS, GROUP_BY_ID, INTENSITIES, QUALITIES, type Compartment } from '../config/patterns'
import {
  activeFindings,
  anaResult,
  answerForImage,
  compartmentText,
  hasOwnAnswer,
  scopedData,
  titerText,
  type Annotation,
  type CompartmentAnswer,
  type ImageAnswer,
} from './annotation'
import type { Manifest } from './manifest'

type Cell = string | number | null | undefined

/** Excel-friendly CSV: UTF-8 with BOM, CRLF line ends, every text cell quoted when needed. */
export function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell): string => {
    if (v === null || v === undefined) return ''
    let s = String(v)
    // A typed note starting with = + - @ must not run as a formula in Excel.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

const STATUS_TEXT: Record<string, string> = { negative: 'Negative', positive: 'Positive', not_assessable: 'Not assessable' }

/** Columns describing one compartment: status, readable findings, group ids, AC codes, intensities. */
function compartmentCells(a: CompartmentAnswer): Cell[] {
  const f = activeFindings(a)
  return [
    a.status ? STATUS_TEXT[a.status] : '',
    a.status === 'positive' ? compartmentText(a) : '',
    f.map((x) => x.group).join('|'),
    f.map((x) => x.code ?? GROUP_BY_ID[x.group]?.codes ?? '').join('|'),
    f.map((x) => (x.intensity ? INTENSITIES.find((i) => i.value === x.intensity)!.label : '')).join('|'),
  ]
}

function compartmentHeader(c: Compartment): string[] {
  return [`${c}_status`, `${c}_findings`, `${c}_groups`, `${c}_codes`, `${c}_intensities`]
}

const QUALITY_TEXT = Object.fromEntries(QUALITIES.map((q) => [q.value, q.label]))
const CONFIDENCE_TEXT: Record<string, string> = { confident: 'Confident', borderline: 'Borderline' }

function ordered(manifest: Manifest, answers: Iterable<Annotation>): Annotation[] {
  const byCode = new Map([...answers].map((a) => [a.sampleCode, a]))
  return manifest.samples.flatMap((s) => (byCode.has(s.code) ? [byCode.get(s.code)!] : []))
}

/** Excel reads "1:160" as a clock time and changes it, so the CSVs write "1 in 160". The JSON keeps the original. */
function titerCell(a: Annotation): string {
  return (titerText(a.data) || 'Not given').replace(/(\d)\s*:\s*(\d)/g, '$1 in $2')
}

export const SAMPLE_HEADER = [
  'sample_code',
  'status',
  'annotator',
  'image_count',
  'images_unusable',
  'images_with_own_answer',
  ...COMPARTMENTS.flatMap((c) => compartmentHeader(c.id)),
  'ana_result',
  'ana_grade',
  'confidence',
  'estimated_titer',
  'note',
  'minutes_spent',
  'created_at',
  'submitted_at',
  'updated_at',
  'catalog_version',
]

/** One row per answered sample, in pool order. */
export function sampleRows(manifest: Manifest, answers: Iterable<Annotation>): Cell[][] {
  const images = new Map(manifest.samples.map((s) => [s.code, s.images]))
  return ordered(manifest, answers).map((a) => {
    const ims = images.get(a.sampleCode) ?? []
    const ana = anaResult(a.data)
    return [
      a.sampleCode,
      a.status,
      a.annotatorName,
      ims.length,
      ims.filter((im) => a.data.imageQuality[im.key] === 'unusable').length,
      ims.filter((im) => hasOwnAnswer(a.data, im.key)).length,
      ...COMPARTMENTS.flatMap((c) => compartmentCells(a.data[c.id])),
      ana.result,
      ana.grade ?? '',
      a.data.confidence ? CONFIDENCE_TEXT[a.data.confidence] : '',
      titerCell(a),
      a.data.note.trim(),
      Math.round((a.secondsSpent / 60) * 10) / 10,
      a.createdAt,
      a.submittedAt ?? '',
      a.updatedAt,
      a.catalogVersion,
    ]
  })
}

export const IMAGE_HEADER = [
  'sample_code',
  'image_no',
  'image_key',
  'status',
  'annotator',
  'quality',
  'answer_source',
  ...COMPARTMENTS.flatMap((c) => compartmentHeader(c.id)),
  'ana_result',
  'ana_grade',
  'sample_confidence',
  'sample_estimated_titer',
]

/**
 * One row per image of every answered sample: the answer that applies to that image (its own
 * answer if it has one, otherwise the sample's), with the image's quality.
 */
export function imageRows(manifest: Manifest, answers: Iterable<Annotation>): Cell[][] {
  const images = new Map(manifest.samples.map((s) => [s.code, s.images]))
  return ordered(manifest, answers).flatMap((a) =>
    (images.get(a.sampleCode) ?? []).map((im, i) => {
      const own = hasOwnAnswer(a.data, im.key)
      const applies: ImageAnswer = answerForImage(a.data, im.key)
      const quality = a.data.imageQuality[im.key] ?? 'good'
      const ana = quality === 'unusable' ? { result: 'Not assessable', grade: null } : anaResult(scopedData(a.data, own ? im.key : null))
      return [
        a.sampleCode,
        i + 1,
        im.key,
        a.status,
        a.annotatorName,
        QUALITY_TEXT[quality] ?? quality,
        own ? 'own answer' : 'sample answer',
        ...COMPARTMENTS.flatMap((c) => compartmentCells(applies[c.id])),
        ana.result,
        ana.grade ?? '',
        a.data.confidence ? CONFIDENCE_TEXT[a.data.confidence] : '',
        titerCell(a),
      ]
    }),
  )
}

/** Everything, lossless: the input for scripts/join_export.py. */
export function exportJson(manifest: Manifest, answers: Iterable<Annotation>, now = new Date()): string {
  return JSON.stringify(
    {
      kind: 'ana-portal-export',
      exportedAt: now.toISOString(),
      catalogVersion: CATALOG_VERSION,
      manifestVersion: manifest.version,
      samples: ordered(manifest, answers).map((a) => ({
        ...a,
        imageKeys: (manifest.samples.find((s) => s.code === a.sampleCode)?.images ?? []).map((im) => im.key),
      })),
    },
    null,
    1,
  )
}

/** Starts a download of text content in the browser. */
export function downloadText(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
