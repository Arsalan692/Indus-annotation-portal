import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Annotation } from '../lib/annotation'
import { loadManifest, type Manifest } from '../lib/manifest'
import type { AnnotationStore } from '../store/annotations'
import { PortalDataContext, type PortalData } from './portalData'

/** Loads the image list and everyone's answers once, and keeps answers current after each save. */
export function PortalDataProvider({ store, children }: { store: AnnotationStore; children: ReactNode }) {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [status, setStatus] = useState<PortalData['status']>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    Promise.all([loadManifest(ctrl.signal), store.listAll()])
      .then(([m, a]) => {
        setManifest(m)
        setAnnotations(a)
        setStatus('ready')
        setError(null)
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Something went wrong while loading.')
        setStatus('error')
      })
    return () => ctrl.abort()
  }, [store, attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }, [])

  const refresh = useCallback(async () => {
    setAnnotations(await store.listAll())
  }, [store])

  const save = useCallback(
    async (a: Annotation) => {
      const saved = await store.save(a)
      setAnnotations((all) => [...all.filter((x) => x.sampleCode !== saved.sampleCode), saved])
      return saved
    },
    [store],
  )

  const value = useMemo<PortalData>(() => {
    const samples = manifest?.samples ?? []
    return {
      status,
      error,
      retry,
      manifest,
      order: samples.map((s) => s.code),
      sampleByCode: new Map(samples.map((s) => [s.code, s])),
      annotationByCode: new Map(annotations.map((a) => [a.sampleCode, a])),
      save,
      refresh,
    }
  }, [status, error, retry, manifest, annotations, save, refresh])

  return <PortalDataContext.Provider value={value}>{children}</PortalDataContext.Provider>
}
