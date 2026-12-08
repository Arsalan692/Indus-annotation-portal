import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { glide } from '../../lib/motion'

export interface IntensityStop<T extends string> {
  value: T
  label: string
  caption: string
}

interface Props<T extends string> {
  label: string
  stops: IntensityStop<T>[]
  value: T | null
  onChange: (v: T) => void
  disabled?: boolean
}

// Fill and glow grow with the step. Blue (the portal accent), never green, so intensity never reads as "good".
const FILL = ['#9db7ee', '#4f7fe3', '#245dd8']
const GLOW = ['0 0 0 0 rgb(36 93 216 / 0)', '0 0 10px 0 rgb(36 93 216 / .28)', '0 0 16px 1px rgb(36 93 216 / .45)']

/**
 * A stepped slider for intensity (1+ → 2+ → 3+/4+). Click a step, drag along the track, or use the
 * arrow keys. Radio semantics underneath, so it reads as a clear single choice to screen readers.
 * Starts empty until the annotator chooses.
 */
export function IntensitySlider<T extends string>({ label, stops, value, onChange, disabled }: Props<T>) {
  const trackRef = useRef<HTMLDivElement>(null)
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const dragging = useRef(false)
  const index = stops.findIndex((s) => s.value === value)
  const n = stops.length
  // Each step sits at the centre of its column; the fill runs from the left edge to the chosen step.
  const pct = index < 0 ? 0 : ((index + 0.5) / n) * 100

  function pick(clientX: number) {
    const r = trackRef.current?.getBoundingClientRect()
    if (!r) return
    const i = Math.min(n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * n)))
    if (stops[i].value !== value) onChange(stops[i].value)
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (disabled || e.button !== 0) return
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    pick(e.clientX)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (disabled || !['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    let i = index < 0 ? 0 : index
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') i = Math.min(n - 1, index < 0 ? 0 : i + 1)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') i = Math.max(0, i - 1)
    if (e.key === 'Home') i = 0
    if (e.key === 'End') i = n - 1
    onChange(stops[i].value)
    refs.current[i]?.focus()
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={cn('select-none', disabled && 'opacity-60')}>
      <div
        ref={trackRef}
        className={cn('relative h-9 touch-none', disabled ? 'cursor-default' : 'cursor-pointer')}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => dragging.current && pick(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {/* Track */}
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-sunken ring-1 ring-inset ring-line" aria-hidden />
        {/* Fill */}
        <motion.div
          className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
          initial={false}
          animate={{ width: `${pct}%`, backgroundColor: FILL[Math.max(0, index)], boxShadow: GLOW[Math.max(0, index)] }}
          transition={glide}
          aria-hidden
        />
        {/* Step marks */}
        {stops.map((s, i) => (
          <span
            key={s.value}
            className={cn(
              'absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-colors duration-200',
              index >= i ? 'border-white bg-white/90' : 'border-line-strong bg-surface',
            )}
            style={{ left: `${((i + 0.5) / n) * 100}%` }}
            aria-hidden
          />
        ))}
        {/* Thumb */}
        {index >= 0 && (
          <motion.span
            className="absolute top-1/2 size-[22px] rounded-full border-2 bg-white"
            initial={false}
            animate={{ left: `${pct}%`, borderColor: FILL[index], boxShadow: `0 1px 3px rgb(20 33 61 / .25), ${GLOW[index]}` }}
            transition={glide}
            style={{ x: '-50%', y: '-50%' }}
            aria-hidden
          />
        )}
      </div>

      <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {stops.map((s, i) => {
          const on = i === index
          return (
            <button
              key={s.value}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on || (index < 0 && i === 0) ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(s.value)}
              className="flex flex-col items-center rounded-md px-1 pb-0.5 pt-0.5 text-center"
            >
              <span className={cn('text-[13px] font-semibold tabular-nums transition-colors duration-200', on ? 'text-accent-strong' : 'text-ink-soft')}>
                {s.label}
              </span>
              <span className="sr-only">, </span>
              <span className={cn('text-[11px] leading-tight transition-colors duration-200', on ? 'text-ink' : 'text-muted')}>{s.caption}</span>
            </button>
          )
        })}
      </div>
      {index < 0 && <p className="mt-0.5 text-center text-[11px] text-faint">Tap or drag to set</p>}
    </div>
  )
}
