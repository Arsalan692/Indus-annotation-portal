import { createContext, useContext } from 'react'
import type { Annotation } from '../lib/annotation'
import type { Manifest, ManifestSample } from '../lib/manifest'

export interface PortalData {
  status: 'loading' | 'ready' | 'error'
  error: string | null
  retry: () => void
  manifest: Manifest | null
  /** Sample codes in the fixed pool order. */
  order: string[]
  sampleByCode: ReadonlyMap<string, ManifestSample>
  annotationByCode: ReadonlyMap<string, Annotation>
  save: (a: Annotation) => Promise<Annotation>
  refresh: () => Promise<void>
}

export const PortalDataContext = createContext<PortalData | null>(null)

export function usePortalData(): PortalData {
  const ctx = useContext(PortalDataContext)
  if (!ctx) throw new Error('usePortalData must be used inside PortalDataProvider')
  return ctx
}
