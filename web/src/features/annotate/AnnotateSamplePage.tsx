import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, ChevronLeft, CloudOff, Eye, SearchX, ShieldCheck, SkipForward } from 'lucide-react'
import { glide } from '../../lib/motion'
import { usePortalData } from '../../app/portalData'
import { useSession } from '../../app/session'
import { Page } from '../../components/layout/Page'
import { Button, ButtonLink } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/toastContext'
import {
  applyScoped,
  emptyData,
  hasOwnAnswer,
  newAnnotation,
  removeOwnAnswer,
  scopedData,
  setAllNegative,
  startOwnAnswer,
  validate,
  type Annotation,
  type AnnotationData,
} from '../../lib/annotation'
import { imageSources, type ManifestSample } from '../../lib/manifest'
import { entryFromAnnotation, nextFree, takenBy } from '../../lib/pool'
import { prefetch } from '../../lib/prefetch'
import { cn } from '../../lib/cn'
import { TakenError } from '../../store/annotations'
import { AnswerPanel } from './AnswerPanel'
import { ImageViewer, type ViewerHandle } from './ImageViewer'
import { ShortcutsDialog } from './ShortcutsDialog'
import { useLoadGate } from './LoadState'
import { TakenSample } from './TakenSample'
import { SampleHistory } from './SampleHistory'

export function AnnotateSamplePage() {
  const { code = '' } = useParams()
  const portal = usePortalData()
  const { session } = useSession()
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
  // Someone else has it (finished, drafting, or open right now). Admins can open finished and draft
  // answers to correct them; everyone else sees the images and who has it.
  const taken = session ? takenBy(code, portal.pool, session.userId) : null
  const adminCanOpen = session?.role === 'admin' && portal.annotationByCode.has(code)
  if (taken && !adminCanOpen) return <TakenSample key={code} sample={sample} name={taken.name} finished={taken.finished} />

  // Keyed by code: every sample starts with fresh local state.
  return <AnnotateSample key={code} sample={sample} />
}

/**
 * Reservations held by open samples. React (in development) mounts components twice; counting
 * holds and releasing a moment later stops that from dropping a reservation that is still wanted.
 */
const holds = new Map<string, number>()
function holdOn(code: string) {
  holds.set(code, (holds.get(code) ?? 0) + 1)
}
function holdOff(code: string, release: () => void) {
  holds.set(code, (holds.get(code) ?? 1) - 1)
  window.setTimeout(() => {
    if ((holds.get(code) ?? 0) <= 0) {
      holds.delete(code)
      release()
    }
  }, 400)
}
const RESERVE_EVERY_MS = 10 * 60_000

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
  const isAdmin = session?.role === 'admin'
  const othersAnswer = !!existing && !!session && existing.annotatorId !== session.userId
  // Admins may correct anyone's answer; everyone else only their own.
  const readOnly = othersAnswer && !isAdmin
  const adminCorrecting = othersAnswer && isAdmin

  const [data, setData] = useState<AnnotationData>(() => {
    const base = existing?.data ?? emptyData(keys)
    // Images always have a quality value, even if the list changed since the answer was saved.
    return { ...base, imageQuality: { ...emptyData(keys).imageQuality, ...base.imageQuality } }
  })
  const [imageIndex, setImageIndex] = useState(0)
  // Which answer the findings belong to: the whole sample (null) or one image's own answer.
  const [chosenScope, setChosenScope] = useState<string | null>(null)
  // Falls back to the whole sample if that image's own answer was removed (or it became Unusable).
  const scope = chosenScope && hasOwnAnswer(data, chosenScope) ? chosenScope : null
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
            toast({ tone: 'warn', title: 'Someone else has this sample', description: `${e.by[0].toUpperCase()}${e.by.slice(1)} started it first. Opening another one.` })
            void portal.refresh().then(() => navigate('/annotate', { replace: true }))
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
  const portalRef = useRef(portal)
  useEffect(() => {
    portalRef.current = portal
  }, [portal])
  const persistRef = useRef(persist)
  useEffect(() => {
    persistRef.current = persist
  }, [persist])

  // ---------- reservation: hold a free sample while it is open ----------
  const startedFree = useRef(!existing && !readOnly)
  useEffect(() => {
    if (!startedFree.current) return
    const code = sample.code
    let cancelled = false
    const hold = () =>
      portal
        .reserve(code)
        .then((ok) => {
          if (ok || cancelled || latest.current) return
          toast({ tone: 'warn', title: 'A colleague just opened this sample', description: 'Opening another one for you.' })
          void portal.refresh().then(() => navigate('/annotate', { replace: true }))
        })
        .catch(() => undefined) // offline: carry on; saving will still refuse a taken sample
    holdOn(code)
    void hold()
    const id = window.setInterval(hold, RESERVE_EVERY_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
      // Opened but never answered: give it back to the pool.
      holdOff(code, () => {
        if (!latest.current) void portal.release(code).catch(() => undefined)
      })
    }
    // Once per sample.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample.code])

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
    // Tab closing or reloading: also give back a sample that was opened but never answered.
    const onPageHide = () => {
      flush()
      if (startedFree.current && !latest.current && !dirty.current) portalRef.current.releaseOnExit(sample.code)
    }
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      flush()
    }
    // Once per sample (the component is keyed by sample code).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------- navigation ----------
  const nextCode = useCallback(
    (saved: Annotation | null) => {
      const pool = new Map(portal.pool)
      if (saved) pool.set(saved.sampleCode, entryFromAnnotation(saved))
      return nextFree(portal.order, pool, session?.userId ?? '', sample.code)
    },
    [portal.pool, portal.order, sample.code, session?.userId],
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
      const first = problems[0]
      // A problem in an image's own answer: open that answer (and image) before scrolling to it.
      if (first.target !== 'confidence') {
        const where = first.image ?? null
        setChosenScope(where)
        if (where) setImageIndex(Math.max(0, keys.indexOf(where)))
      }
      window.setTimeout(() => document.getElementById(`section-${first.target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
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
  }, [readOnly, data, persist, sample.code, toast, goNext, editing, navigate, keys])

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
          if (!readOnly) {
            const d = dataRef.current
            change(applyScoped(d, scope, setAllNegative(scopedData(d, scope))))
          }
          break
        case '?':
          setShortcutsOpen(true)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [saveAndNext, readOnly, change, sample.images.length, scope])

  // ---------- warm the cache: rest of this sample, then the likely next sample ----------
  useEffect(() => {
    const t = window.setTimeout(() => {
      sample.images.forEach((im) => prefetch(imageSources(im, 'full')))
      const next = nextFree(portal.order, portal.pool, session?.userId ?? '', sample.code)
      const ns = next ? portal.sampleByCode.get(next) : undefined
      ns?.images.forEach((im) => {
        prefetch(imageSources(im, 'preview'))
        prefetch(imageSources(im, 'thumb'))
      })
      ns?.images.forEach((im) => prefetch(imageSources(im, 'full')))
    }, 1200)
    return () => window.clearTimeout(t)
    // Only per sample; answers changing shouldn't restart prefetching.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample.code])

  const status: 'new' | 'draft' | 'submitted' = existing ? existing.status : 'new'
  const remaining = issues.length

  return (
    <div className="flex h-full min-h-[calc(100dvh-var(--header-h))] flex-col side:h-[calc(100dvh-var(--header-h))] side:min-h-0 side:flex-row">
      <section aria-label="Images" className="h-[clamp(210px,36dvh,300px)] shrink-0 md:h-[clamp(260px,48dvh,620px)] side:h-auto side:min-w-0 side:flex-1">
        <ImageViewer
          ref={viewer}
          sampleCode={sample.code}
          images={sample.images}
          index={imageIndex}
          onIndexChange={setImageIndex}
          quality={data.imageQuality}
        />
      </section>

      <aside aria-label="Answers" className="flex min-h-0 flex-1 flex-col border-line bg-canvas side:w-[min(54%,var(--answers-w))] side:flex-none side:border-l">
        {/* relative: keeps absolutely positioned descendants (screen-reader text) inside this scroller */}
        <div className="scroll-quiet relative flex-1 overflow-y-auto px-4 pb-6 pt-4 sm:px-5">
          {adminCorrecting && existing && (
            <div className="mb-4 flex items-start gap-2.5 rounded-[var(--radius-control)] border border-warn-line bg-warn-soft px-3.5 py-2.5 text-[13px] text-[#5f3f08]">
              <ShieldCheck size={16} className="mt-0.5" aria-hidden />
              <p>
                You’re correcting <span className="font-semibold">{existing.annotatorName}</span>’s sample as an admin. It stays theirs; your changes are
                recorded in its history.
              </p>
            </div>
          )}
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
            scope={scope}
            onScope={(key) => {
              setChosenScope(key)
              if (key) setImageIndex(Math.max(0, keys.indexOf(key)))
            }}
            onStartOwn={(key) => {
              change(startOwnAnswer(data, key))
              setChosenScope(key)
              setImageIndex(Math.max(0, keys.indexOf(key)))
            }}
            onRemoveOwn={(key) => {
              change(removeOwnAnswer(data, key))
              setChosenScope(null)
            }}
          />
          {isAdmin && existing?.status === 'submitted' && <SampleHistory code={sample.code} refreshKey={existing.updatedAt} />}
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
