import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, ChevronLeft, CloudOff, Eye, SearchX, SkipForward } from 'lucide-react'
import { glide } from '../../lib/motion'
import { usePortalData } from '../../app/portalData'
import { useSession } from '../../app/session'
import { Page } from '../../components/layout/Page'
import { Button, ButtonLink } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/toastContext'
import {
  emptyData,
  newAnnotation,
  setAllNegative,
  validate,
  type Annotation,
  type AnnotationData,
} from '../../lib/annotation'
import { imageUrl, type ManifestSample } from '../../lib/manifest'
import { nextFree } from '../../lib/pool'
import { prefetch } from '../../lib/prefetch'
import { cn } from '../../lib/cn'
import { TakenError } from '../../store/annotations'
import { AnswerPanel } from './AnswerPanel'
import { ImageViewer, type ViewerHandle } from './ImageViewer'
import { ShortcutsDialog } from './ShortcutsDialog'
import { useLoadGate } from './LoadState'

export function AnnotateSamplePage() {
  const { code = '' } = useParams()
  const portal = usePortalData()
  const gate = useLoadGate()
  if (gate) return gate

  const sample = portal.sampleByCode.get(code)
  if (!sample) {
    return (
      <Page>
        <EmptyState
          className="py-24"
          icon={<SearchX size={20} />}
          title={`There is no sample ${code}`}
          action={<ButtonLink to="/annotate" variant="primary">Go to the next sample</ButtonLink>}
        >
          The code may be mistyped, or the link is from another dataset.
        </EmptyState>
      </Page>
    )
  }
  // Keyed by code: every sample starts with fresh local state.
  return <AnnotateSample key={code} sample={sample} />
}

type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: number } | { kind: 'error'; message: string }

const AUTOSAVE_MS = 700
const MAX_INTERVAL_S = 600 // a long idle gap counts as at most 10 minutes of work

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

function AnnotateSample({ sample }: { sample: ManifestSample }) {
  const portal = usePortalData()
  const { session } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const viewer = useRef<ViewerHandle>(null)

  const keys = useMemo(() => sample.images.map((i) => i.key), [sample])
  const existing = portal.annotationByCode.get(sample.code) ?? null
  const readOnly = !!existing && !!session && existing.annotatorId !== session.userId

  const [data, setData] = useState<AnnotationData>(() => {
    const base = existing?.data ?? emptyData(keys)
    // Images always have a quality value, even if the list changed since the answer was saved.
    return { ...base, imageQuality: { ...emptyData(keys).imageQuality, ...base.imageQuality } }
  })
  const [imageIndex, setImageIndex] = useState(0)
  const [showIssues, setShowIssues] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>(existing ? { kind: 'saved', at: Date.parse(existing.updatedAt) } : { kind: 'idle' })
  const [submitting, setSubmitting] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  // Opened as an already finished sample: the main button saves changes and goes back, instead of moving on.
  const [editing] = useState(() => existing?.status === 'submitted' && !readOnly)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  const dirty = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef<Annotation | null>(existing)
  const activeSince = useRef<number | null>(null)
  const banked = useRef(0)

  const issues = useMemo(() => validate(data), [data])

  // ---------- time spent (only while the tab is visible) ----------
  useEffect(() => {
    if (document.visibilityState === 'visible') activeSince.current = Date.now()
    const onVis = () => {
      if (document.visibilityState === 'hidden' && activeSince.current) {
        banked.current += Math.min((Date.now() - activeSince.current) / 1000, MAX_INTERVAL_S)
        activeSince.current = null
      } else if (document.visibilityState === 'visible') activeSince.current = Date.now()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const takeSeconds = useCallback(() => {
    let s = banked.current
    if (activeSince.current) s += Math.min((Date.now() - activeSince.current) / 1000, MAX_INTERVAL_S)
    banked.current = 0
    activeSince.current = document.visibilityState === 'visible' ? Date.now() : null
    return Math.round(s)
  }, [])

  // ---------- saving ----------
  // Saves run one after another (never overlapping), and a submitted sample is never turned back
  // into a draft: later saves of a submitted sample stay submitted.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const persist = useCallback(
    (next: AnnotationData, requested: Annotation['status']): Promise<Annotation | null> => {
      const run = async (): Promise<Annotation | null> => {
        if (!session || readOnly) return null
        const base = latest.current ?? newAnnotation(sample.code, keys, { userId: session.userId, name: session.name })
        const status: Annotation['status'] = base.status === 'submitted' ? 'submitted' : requested
        const now = new Date().toISOString()
        const record: Annotation = {
          ...base,
          data: next,
          status,
          submittedAt: status === 'submitted' ? (base.submittedAt ?? now) : base.submittedAt,
          secondsSpent: base.secondsSpent + takeSeconds(),
        }
        // Cleared now; a change made while this save runs sets it again and is saved next.
        dirty.current = false
        setSaveState({ kind: 'saving' })
        try {
          const saved = await portal.save(record)
          latest.current = saved
          setSaveState({ kind: 'saved', at: Date.now() })
          return saved
        } catch (e) {
          dirty.current = true
          if (e instanceof TakenError) {
            toast({ tone: 'warn', title: 'Someone else has this sample', description: `${e.by} started it first. Opening another one.` })
            navigate('/annotate', { replace: true })
            return null
          }
          setSaveState({ kind: 'error', message: e instanceof Error ? e.message : 'Could not save.' })
          return null
        }
      }
      const p = queue.current.then(run, run)
      queue.current = p
      return p
    },
    [session, readOnly, sample.code, keys, portal, takeSeconds, toast, navigate],
  )
  const persistRef = useRef(persist)
  useEffect(() => {
    persistRef.current = persist
  }, [persist])

  // Autosave a little after each change. A submitted sample is only re-saved while still complete.
  const change = useCallback(
    (next: AnnotationData) => {
      if (readOnly) return
      setData(next)
      dirty.current = true
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        if (latest.current?.status === 'submitted' && validate(next).length > 0) return
        void persist(next, 'draft')
      }, AUTOSAVE_MS)
    },
    [readOnly, persist],
  )

  // Leaving the sample (navigation, closing the tab): flush a pending autosave.
  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])
  // Runs only when the page is hidden or the sample is left (not on every re-render).
  useEffect(() => {
    const flush = () => {
      window.clearTimeout(timer.current)
      if (!dirty.current) return
      const submitted = latest.current?.status === 'submitted'
      if (submitted && validate(dataRef.current).length > 0) return
      void persistRef.current(dataRef.current, 'draft')
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  // ---------- navigation ----------
  const nextCode = useCallback(
    (saved: Annotation | null) => {
      const map = new Map(portal.annotationByCode)
      if (saved) map.set(saved.sampleCode, saved)
      return nextFree(portal.order, map, sample.code)
    },
    [portal.annotationByCode, portal.order, sample.code],
  )

  const goNext = useCallback(
    (saved: Annotation | null) => {
      const next = nextCode(saved)
      navigate(next ? `/annotate/${next}` : '/annotate')
    },
    [nextCode, navigate],
  )

  const saveAndNext = useCallback(async () => {
    if (readOnly) return goNext(null)
    setShowIssues(true)
    const problems = validate(data)
    if (problems.length > 0) {
      document.getElementById(`section-${problems[0].target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      toast({
        tone: 'warn',
        title: problems.length === 1 ? '1 thing still needed' : `${problems.length} things still needed`,
        description: problems[0].message,
      })
      return
    }
    window.clearTimeout(timer.current)
    setSubmitting(true)
    const saved = await persist(data, 'submitted')
    setSubmitting(false)
    if (!saved) return
    // A short beat with a tick on the button, so the save is felt before the next sample appears.
    setJustSaved(true)
    toast(
      editing
        ? { title: `${sample.code} updated`, description: 'Your changes are saved.' }
        : { title: `${sample.code} saved`, description: 'Opening the next sample.' },
    )
    await new Promise((r) => window.setTimeout(r, 320))
    if (editing) {
      if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) navigate(-1)
      else navigate('/')
    } else goNext(saved)
  }, [readOnly, data, persist, sample.code, toast, goNext, editing, navigate])

  const skip = useCallback(() => goNext(latest.current), [goNext])
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        void saveAndNext()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      if (document.querySelector('[role="dialog"]:not([aria-label$="full screen"]), [role="menu"]')) return
      const inGroup = (e.target as HTMLElement | null)?.closest?.('[role="radiogroup"], [role="tablist"]')
      switch (e.key) {
        case 'ArrowLeft':
        case 'ArrowRight':
          if (inGroup) return
          e.preventDefault()
          setImageIndex((i) => (i + (e.key === 'ArrowRight' ? 1 : -1) + sample.images.length) % sample.images.length)
          break
        case 'f':
        case 'F':
          viewer.current?.toggleFullScreen()
          break
        case '0':
          viewer.current?.fit()
          break
        case '1':
          viewer.current?.oneToOne()
          break
        case '+':
        case '=':
          viewer.current?.zoomBy(1.4)
          break
        case '-':
        case '_':
          viewer.current?.zoomBy(1 / 1.4)
          break
        case 'n':
        case 'N':
          if (!readOnly) change(setAllNegative(dataRef.current))
          break
        case '?':
          setShortcutsOpen(true)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [saveAndNext, readOnly, change, sample.images.length])

  // ---------- warm the cache: rest of this sample, then the likely next sample ----------
  useEffect(() => {
    const t = window.setTimeout(() => {
      sample.images.forEach((im) => prefetch(imageUrl(im.full)))
      const next = nextFree(portal.order, portal.annotationByCode, sample.code)
      const ns = next ? portal.sampleByCode.get(next) : undefined
      ns?.images.forEach((im) => {
        prefetch(imageUrl(im.preview))
        prefetch(imageUrl(im.thumb))
      })
      ns?.images.forEach((im) => prefetch(imageUrl(im.full)))
    }, 1200)
    return () => window.clearTimeout(t)
    // Only per sample; answers changing shouldn't restart prefetching.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample.code])

  const status: 'new' | 'draft' | 'submitted' = existing ? existing.status : 'new'
  const remaining = issues.length

  return (
    <div className="flex h-full min-h-[calc(100dvh-var(--header-h))] flex-col lg:h-[calc(100dvh-var(--header-h))] lg:flex-row">
      <section aria-label="Images" className="h-[clamp(260px,48dvh,620px)] shrink-0 lg:h-auto lg:flex-1">
        <ImageViewer
          ref={viewer}
          sampleCode={sample.code}
          images={sample.images}
          index={imageIndex}
          onIndexChange={setImageIndex}
          quality={data.imageQuality}
        />
      </section>

      <aside aria-label="Answers" className="flex min-h-0 flex-1 flex-col border-line bg-canvas lg:w-[460px] lg:flex-none lg:border-l xl:w-[500px]">
        {/* relative: keeps absolutely positioned descendants (screen-reader text) inside this scroller */}
        <div className="scroll-quiet relative flex-1 overflow-y-auto px-4 pb-6 pt-4 sm:px-5">
          {readOnly && existing && (
            <div className="mb-4 flex items-start gap-2.5 rounded-[var(--radius-control)] border border-accent-line bg-accent-soft px-3.5 py-2.5 text-[13px] text-[#1d3a78]">
              <Eye size={16} className="mt-0.5" aria-hidden />
              <p>
                Labelled by <span className="font-semibold">{existing.annotatorName}</span>. You can look, but only they can change it.
              </p>
            </div>
          )}
          <AnswerPanel
            sampleCode={sample.code}
            images={sample.images}
            activeIndex={imageIndex}
            onSelectImage={setImageIndex}
            data={data}
            onChange={change}
            issues={issues}
            showIssues={showIssues}
            status={status}
            readOnly={readOnly}
            onShowShortcuts={() => setShortcutsOpen(true)}
          />
        </div>

        <footer className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-line bg-surface/95 px-3 py-2.5 backdrop-blur sm:px-4">
          <Button
            variant="ghost"
            size="md"
            onClick={() => navigate(-1)}
            disabled={!canGoBack}
            aria-label="Back to the previous page"
            title="Back"
            className="px-2.5"
          >
            <ChevronLeft size={18} />
          </Button>

          <div className="min-w-0 flex-1 text-xs leading-tight" aria-live="polite">
            <SaveStatus state={saveState} readOnly={readOnly} />
            {!readOnly && showIssues && remaining > 0 && (
              <p className="mt-0.5 truncate font-medium text-warn">{remaining === 1 ? '1 thing still needed' : `${remaining} things still needed`}</p>
            )}
          </div>

          {!readOnly && !editing && (
            <Button variant="ghost" onClick={skip} icon={<SkipForward size={16} />} className="hidden sm:inline-flex" title="Leave this sample for now">
              Skip
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => void saveAndNext()}
            loading={submitting}
            disabled={justSaved}
            iconRight={
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={justSaved ? 'done' : 'next'}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  transition={glide}
                  className="flex"
                >
                  {justSaved ? <Check size={17} strokeWidth={2.6} /> : <ArrowRight size={17} />}
                </motion.span>
              </AnimatePresence>
            }
            className={cn('min-w-[132px]', !readOnly && showIssues && remaining > 0 && 'bg-[#5d82d6]', justSaved && 'disabled:bg-accent disabled:border-accent')}
          >
            {readOnly ? 'Next sample' : justSaved ? 'Saved' : editing ? 'Save changes' : 'Save & next'}
          </Button>
        </footer>
      </aside>

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  )
}

function SaveStatus({ state, readOnly }: { state: SaveState; readOnly: boolean }) {
  if (readOnly) return <p className="text-muted">View only</p>
  switch (state.kind) {
    case 'idle':
      return <p className="text-muted">Not started</p>
    case 'saving':
      return (
        <p className="flex items-center gap-1.5 text-muted">
          <Spinner size={12} /> Saving…
        </p>
      )
    case 'saved':
      return (
        <p className="truncate text-muted">
          Saved <span className="hidden sm:inline">{new Date(state.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
        </p>
      )
    case 'error':
      return (
        <p className="flex items-center gap-1.5 font-medium text-danger" title={state.message}>
          <CloudOff size={13} aria-hidden /> Not saved. Your next change will retry.
        </p>
      )
  }
}
