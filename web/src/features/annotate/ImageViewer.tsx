import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { motion } from 'motion/react'
import { AlertTriangle, Check, Expand, Minus, Plus, RotateCw, Shrink, X } from 'lucide-react'
import { glide } from '../../lib/motion'
import { QUALITIES, type ImageQuality } from '../../config/patterns'
import { imageSrc, type ManifestImage } from '../../lib/manifest'
import { HostImg } from './HostImg'
import { isLoaded, markLoaded } from '../../lib/prefetch'
import { cn } from '../../lib/cn'
import { Spinner } from '../../components/ui/Spinner'
import { Kbd } from '../../components/ui/Kbd'

export interface ViewerHandle {
  fit: () => void
  oneToOne: () => void
  zoomBy: (factor: number) => void
  toggleFullScreen: () => void
}

interface Props {
  sampleCode: string
  images: ManifestImage[]
  index: number
  onIndexChange: (index: number) => void
  quality: Record<string, ImageQuality>
}

type View = { key: string; scale: number; x: number; y: number }

const PAD = 12
const MAX_SCALE = 8

/**
 * Shows one image of the sample at its original pixels. Fits to the screen first; wheel / pinch /
 * buttons zoom around the pointer, drag pans, double-click toggles fit and 1:1 pixels.
 * A sharp preview appears at once and the full-quality file replaces it when it has loaded.
 * No brightness or contrast filters: intensity must be judged on the real image.
 */
export const ImageViewer = forwardRef<ViewerHandle, Props>(function ImageViewer(
  { sampleCode, images, index, onIndexChange, quality },
  ref,
) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<View | null>(null)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null)

  const img = images[index]
  const fullUrl = imageSrc(img, 'full')
  const fullReady = loadedUrl === fullUrl || isLoaded(fullUrl)
  const fullFailed = failedUrl === fullUrl

  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fitScale = size.w > 0 ? Math.min((size.w - PAD * 2) / img.width, (size.h - PAD * 2) / img.height) : 0
  const minScale = Math.min(fitScale, 1)

  const clamp = useCallback(
    (v: View): View => {
      const s = Math.min(Math.max(v.scale, minScale), Math.max(MAX_SCALE, fitScale))
      const w = img.width * s
      const h = img.height * s
      const x = w <= size.w ? (size.w - w) / 2 : Math.min(0, Math.max(size.w - w, v.x))
      const y = h <= size.h ? (size.h - h) / 2 : Math.min(0, Math.max(size.h - h, v.y))
      return { key: v.key, scale: s, x, y }
    },
    [img.width, img.height, size.w, size.h, minScale, fitScale],
  )

  const fitView: View = clamp({ key: img.key, scale: fitScale, x: 0, y: 0 })
  // A view belongs to one image; switching images (or resizing while fitted) shows the fitted view.
  const current = view && view.key === img.key ? clamp(view) : fitView
  const isFit = Math.abs(current.scale - fitScale) < 1e-6

  /** The latest view for this image (state updates may batch several pointer events). */
  const baseOf = useCallback(
    (prev: View | null): View => (prev && prev.key === img.key ? clamp(prev) : clamp({ key: img.key, scale: fitScale, x: 0, y: 0 })),
    [img.key, clamp, fitScale],
  )

  const scaleAround = useCallback(
    (base: View, s: number, cx: number, cy: number, fromX = cx, fromY = cy): View => {
      const s1 = Math.min(Math.max(s, minScale), Math.max(MAX_SCALE, fitScale))
      const r = s1 / base.scale
      return clamp({ key: img.key, scale: s1, x: cx - (fromX - base.x) * r, y: cy - (fromY - base.y) * r })
    },
    [img.key, clamp, minScale, fitScale],
  )

  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      setView((prev) => {
        const base = baseOf(prev)
        return scaleAround(base, base.scale * factor, cx, cy)
      })
    },
    [baseOf, scaleAround],
  )

  // Zooms from buttons and keys glide; direct manipulation (drag, wheel, pinch) follows the hand instantly.
  const [smoothKey, setSmoothKey] = useState<string | null>(null)
  const fit = useCallback(() => {
    setSmoothKey(img.key)
    setView(null)
  }, [img.key])
  const oneToOne = useCallback(() => {
    setSmoothKey(img.key)
    zoomAt(1 / current.scale, size.w / 2, size.h / 2)
  }, [img.key, current.scale, zoomAt, size.w, size.h])
  const zoomBy = useCallback(
    (f: number) => {
      setSmoothKey(img.key)
      zoomAt(f, size.w / 2, size.h / 2)
    },
    [img.key, zoomAt, size.w, size.h],
  )

  // ---------- full screen ----------
  // The viewer fills the whole window (covering the header and answers) and, where the browser
  // allows, the whole screen too. Esc or the Exit button returns. Zoom resets to fit both ways.
  const [expanded, setExpanded] = useState(false)

  const exitFullScreen = useCallback(() => {
    setExpanded(false)
    setView(null)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
  }, [])

  const toggleFullScreen = useCallback(() => {
    if (expanded) return exitFullScreen()
    setExpanded(true)
    setView(null)
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined)
  }, [expanded, exitFullScreen])

  useEffect(() => {
    if (!expanded) return
    // Browser full screen ended (the browser handles Esc itself): leave our mode too. Only once it
    // had really started; some embedded browsers refuse or drop it, and then the window-filling
    // mode alone stays on.
    let entered = !!document.fullscreenElement
    const onChange = () => {
      if (document.fullscreenElement) entered = true
      else if (entered) {
        entered = false
        setExpanded(false)
        setView(null)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) exitFullScreen()
    }
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [expanded, exitFullScreen])

  // Leaving the sample while in full screen: give the browser its normal window back.
  useEffect(
    () => () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
    },
    [],
  )

  useImperativeHandle(ref, () => ({ fit, oneToOne, zoomBy, toggleFullScreen }), [fit, oneToOne, zoomBy, toggleFullScreen])

  // Wheel zoom needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setSmoothKey(null)
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  function local(e: PointerEvent) {
    const r = stageRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    // Presses on the toolbar and badges belong to those buttons, not to dragging the image
    // (capturing the pointer here would swallow their clicks).
    if ((e.target as HTMLElement).closest('button, a, [role="button"]')) return
    setSmoothKey(null)
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    pinch.current = null
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    const pts = [...pointers.current.values()]
    if (pts.length === 1) {
      const dx = p.x - prev.x
      const dy = p.y - prev.y
      setView((v) => {
        const base = baseOf(v)
        return clamp({ ...base, x: base.x + dx, y: base.y + dy })
      })
    } else if (pts.length === 2) {
      const [a, b] = pts
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const last = pinch.current
      if (last) {
        // Zoom by the change in finger distance, keeping the point under the fingers in place.
        setView((v) => {
          const base = baseOf(v)
          return scaleAround(base, base.scale * (dist / last.dist), mid.x, mid.y, last.mid.x, last.mid.y)
        })
      }
      pinch.current = { dist, mid }
    }
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  function onDoubleClick(e: MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button, a, [role="button"]')) return
    const r = stageRef.current!.getBoundingClientRect()
    setSmoothKey(img.key)
    if (current.scale < 0.999) zoomAt(1 / current.scale, e.clientX - r.left, e.clientY - r.top)
    else fit()
  }

  const q = quality[img.key] ?? 'good'
  const qLabel = QUALITIES.find((x) => x.value === q)?.label ?? q
  const pct = Math.round(current.scale * 100)

  return (
    <div
      className={cn('flex flex-col bg-viewer text-[#c4cad4]', expanded ? 'fixed inset-0 z-[70]' : 'h-full min-h-0')}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded || undefined}
      aria-label={expanded ? `Sample ${sampleCode}, full screen` : undefined}
    >
      <div
        ref={stageRef}
        role="img"
        aria-label={`Sample ${sampleCode}, image ${index + 1} of ${images.length}, shown at ${pct}%. Drag to move, scroll or pinch to zoom.`}
        className={cn('relative min-h-0 flex-1 touch-none select-none overflow-hidden', isFit ? 'cursor-zoom-in' : 'cursor-grab active:cursor-grabbing')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
      >
        {size.w > 0 && (
          <div
            className="absolute left-0 top-0 origin-top-left will-change-transform"
            style={{
              width: img.width,
              height: img.height,
              transform: `translate3d(${current.x}px, ${current.y}px, 0) scale(${current.scale})`,
              transition: smoothKey === img.key ? 'transform 300ms cubic-bezier(.22, 1, .36, 1)' : 'none',
              imageRendering: current.scale >= 2 ? 'pixelated' : 'auto',
            }}
          >
            <HostImg
              key={`p-${img.key}`}
              image={img}
              kind="preview"
              draggable={false}
              decoding="async"
              fetchPriority="high"
              className="absolute inset-0 h-full w-full"
            />
            {!fullFailed && (
              <HostImg
                key={`f-${img.key}-${retryNonce}`}
                image={img}
                kind="full"
                retry={retryNonce}
                draggable={false}
                decoding="async"
                onLoad={() => {
                  markLoaded(fullUrl)
                  setLoadedUrl(fullUrl)
                }}
                onAllFailed={() => setFailedUrl(fullUrl)}
                className={cn('absolute inset-0 h-full w-full transition-opacity duration-300', fullReady ? 'opacity-100' : 'opacity-0')}
              />
            )}
          </div>
        )}

        {/* Top bar: position and status */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
              {expanded && <span className="mr-1.5 font-semibold">{sampleCode} ·</span>}
              Image {index + 1} of {images.length}
            </span>
            {q !== 'good' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#5c3d08]/85 px-2.5 py-1 text-xs font-medium text-[#ffe2a8] backdrop-blur">
                <AlertTriangle size={12} aria-hidden /> {qLabel}
              </span>
            )}
          </div>
          <div className="pointer-events-auto flex items-center gap-2" aria-live="polite">
            {fullFailed ? (
              <button
                onClick={() => {
                  setFailedUrl(null)
                  setRetryNonce((n) => n + 1)
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#5c1f1a]/85 px-2.5 py-1 text-xs font-medium text-[#ffd1cc] backdrop-blur hover:bg-[#6e2620]"
              >
                <RotateCw size={12} aria-hidden /> Full image didn’t load. Retry
              </button>
            ) : fullReady ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                <Check size={12} aria-hidden /> Full quality
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/55 px-2.5 py-1 text-xs font-medium text-white/85 backdrop-blur">
                <Spinner size={12} /> Loading full quality
              </span>
            )}
            {expanded && (
              <button
                type="button"
                onClick={exitFullScreen}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-white px-3 text-sm font-medium text-ink shadow-lg transition-colors hover:bg-[#e8eefb]"
              >
                <X size={16} aria-hidden /> Exit full screen <Kbd>Esc</Kbd>
              </button>
            )}
          </div>
        </div>

        {/* Zoom controls: clear words, big targets (bigger in full screen) */}
        <div
          className={cn(
            'absolute bottom-3 right-3 flex items-center gap-1 rounded-[12px] border border-white/10 bg-black/65 p-1 text-white shadow-lg backdrop-blur',
            expanded && 'bottom-5 right-1/2 translate-x-1/2 gap-1.5 p-1.5',
          )}
        >
          <ZoomButton label="Zoom out (−)" onClick={() => zoomBy(1 / 1.4)} big={expanded}>
            <Minus size={17} />
          </ZoomButton>
          <span className="w-12 text-center text-xs tabular-nums text-white/85" aria-hidden>
            {pct}%
          </span>
          <ZoomButton label="Zoom in (+)" onClick={() => zoomBy(1.4)} big={expanded}>
            <Plus size={17} />
          </ZoomButton>
          <span className="mx-0.5 h-5 w-px bg-white/15" aria-hidden />
          <ZoomButton label="Fit the whole image (0)" onClick={fit} active={isFit} big={expanded} wide>
            Fit
          </ZoomButton>
          <ZoomButton label="Actual pixels, 1:1 (1)" onClick={oneToOne} active={Math.abs(current.scale - 1) < 1e-6} big={expanded} wide>
            1:1
          </ZoomButton>
          <span className="mx-0.5 h-5 w-px bg-white/15" aria-hidden />
          <ZoomButton label={expanded ? 'Exit full screen (F)' : 'Full screen (F)'} onClick={toggleFullScreen} active={expanded} big={expanded} wide>
            {expanded ? <Shrink size={16} aria-hidden /> : <Expand size={16} aria-hidden />}
            <span className="hidden sm:inline">{expanded ? 'Exit' : 'Full screen'}</span>
          </ZoomButton>
        </div>
      </div>

      {images.length > 1 && (
        <div className="scroll-quiet flex shrink-0 gap-2 overflow-x-auto border-t border-white/10 bg-viewer-2 px-3 py-2.5" role="tablist" aria-label="Images of this sample">
          {images.map((im, i) => {
            const iq = quality[im.key] ?? 'good'
            const active = i === index
            return (
              <button
                key={im.key}
                role="tab"
                aria-selected={active}
                aria-label={`Image ${i + 1}${iq !== 'good' ? `, flagged: ${QUALITIES.find((x) => x.value === iq)?.label}` : ''}`}
                onClick={() => onIndexChange(i)}
                className={cn(
                  'relative shrink-0 overflow-hidden rounded-md bg-black transition-opacity duration-200',
                  expanded ? 'h-16 w-[86px]' : 'h-14 w-[74px]',
                  active ? 'opacity-100' : 'opacity-60 hover:opacity-100',
                )}
              >
                <HostImg image={im} kind="thumb" className="h-full w-full object-cover" draggable={false} loading="lazy" />
                {active && (
                  <motion.span
                    layoutId={`thumb-ring-${sampleCode}`}
                    transition={glide}
                    className="pointer-events-none absolute inset-0 rounded-md shadow-[inset_0_0_0_2px_#6f9cf0]"
                    aria-hidden
                  />
                )}
                <span className="absolute bottom-0.5 left-1 rounded bg-black/60 px-1 text-[10px] font-semibold text-white">{i + 1}</span>
                {iq !== 'good' && (
                  <span className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-[#e9b24c] text-[#3b2604]" aria-hidden>
                    <AlertTriangle size={10} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
})

function ZoomButton({ label, onClick, active, big, wide, children }: {
  label: string
  onClick: () => void
  active?: boolean
  big?: boolean
  /** Holds text (e.g. "Fit"), so it gets side padding instead of a square. */
  wide?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'flex items-center justify-center gap-1.5 rounded-md text-[12.5px] font-semibold transition-colors duration-150 hover:bg-white/15',
        big ? 'h-10' : 'h-8',
        wide ? 'px-2.5' : big ? 'w-10' : 'w-8',
        active && 'bg-white/15 text-[#a9c4f7]',
      )}
    >
      {children}
    </button>
  )
}
