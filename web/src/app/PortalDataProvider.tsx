import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Annotation } from '../lib/annotation'
import { loadManifest, type Manifest } from '../lib/manifest'
import { mergePool, type PoolEntry } from '../lib/pool'
import type { AnnotationStore } from '../store/annotations'
import { useSession } from './session'
import { PortalDataContext, type PortalData } from './portalData'

const REFRESH_MS = 30_000

/**
 * Loads the image list, the team's pool and the answers this user may read, keeps them current
 * after each save, and refreshes the pool regularly so colleagues' work shows up.
 */
export function PortalDataProvider({ store, children }: { store: AnnotationStore; children: ReactNode }) {
  const { session } = useSession()
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [entries, setEntries] = useState<PoolEntry[]>([])
  const [answers, setAnswers] = useState<Annotation[]>([])
  const [status, setStatus] = useState<PortalData['status']>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const loading = useRef(false)

  useEffect(() => {
    const ctrl = new AbortController()
    Promise.all([loadManifest(ctrl.signal), store.listPool(), store.listAnswers()])
      .then(([m, p, a]) => {
        setManifest(m)
        setEntries(p)
        setAnswers(a)
        setStatus('ready')
        setError(null)
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Something went wrong while loading.')
        setStatus('error')
      })
    return () => ctrl.abort()
  }, [store, attempt, session?.userId])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }, [])

  const refresh = useCallback(async () => {
    if (loading.current) return
    loading.current = true
    try {
      const [p, a] = await Promise.all([store.listPool(), store.listAnswers()])
      setEntries(p)
      setAnswers(a)
    } catch {
      // Keep showing what we have; the next refresh tries again.
    } finally {
      loading.current = false
    }
  }, [store])

  // Colleagues' progress: refresh regularly while the tab is visible, and on returning to it.
  useEffect(() => {
    if (status !== 'ready') return
    const tick = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const id = window.setInterval(tick, REFRESH_MS)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
    }
  }, [status, refresh])

  const save = useCallback(
    async (a: Annotation) => {
      if (!session) throw new Error('Not signed in.')
      const saved = await store.save(a, { userId: session.userId, name: session.name })
      setAnswers((all) => [...all.filter((x) => x.sampleCode !== saved.sampleCode), saved])
      return saved
    },
    [store, session],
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
      pool: mergePool(entries, answers),
      annotationByCode: new Map(answers.map((a) => [a.sampleCode, a])),
      save,
      reserve: (code) => store.reserve(code),
      release: (code) => store.release(code),
      releaseOnExit: (code) => store.releaseOnExit?.(code),
      history: (code) => store.history(code),
      refresh,
    }
  }, [status, error, retry, manifest, entries, answers, save, store, refresh])

  return <PortalDataContext.Provider value={value}>{children}</PortalDataContext.Provider>
}
