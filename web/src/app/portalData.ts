import { createContext, useContext } from 'react'
import type { Annotation } from '../lib/annotation'
import type { Manifest, ManifestSample } from '../lib/manifest'
import type { Pool } from '../lib/pool'
import type { HistoryEntry } from '../store/annotations'

export interface PortalData {
  status: 'loading' | 'ready' | 'error'
  error: string | null
  retry: () => void
  manifest: Manifest | null
  /** Sample codes in the fixed pool order. */
  order: string[]
  sampleByCode: ReadonlyMap<string, ManifestSample>
  /** Who has which sample (answers and reservations), for everyone. */
  pool: Pool
  /** Full answers this user may read: their own, or everyone's for admins. */
  annotationByCode: ReadonlyMap<string, Annotation>
  save: (a: Annotation) => Promise<Annotation>
  reserve: (code: string) => Promise<boolean>
  release: (code: string) => Promise<void>
  /** Release while the page is closing (fire and forget). */
  releaseOnExit: (code: string) => void
  history: (code: string) => Promise<HistoryEntry[]>
  /** Reload the pool and answers now (they also refresh every 30 s and when the window regains focus). */
  refresh: () => Promise<void>
}

export const PortalDataContext = createContext<PortalData | null>(null)

export function usePortalData(): PortalData {
  const ctx = useContext(PortalDataContext)
  if (!ctx) throw new Error('usePortalData must be used inside PortalDataProvider')
  return ctx
}
