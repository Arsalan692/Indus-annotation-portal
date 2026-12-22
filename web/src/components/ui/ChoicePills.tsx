import { useId, useRef, type KeyboardEvent } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { glide } from '../../lib/motion'

interface ChoicePillsProps<T extends string> {
  label: string
  options: Array<{ value: T; label: string; meta?: string }>
  /** null: nothing chosen yet. */
  value: T | null
  onChange: (v: T) => void
  /** For optional choices: pressing the chosen pill again clears it. */
  onClear?: () => void
  disabled?: boolean
}

/** Single choice that wraps onto several lines; the dark highlight glides to the chosen pill. */
export function ChoicePills<T extends string>({ label, options, value, onChange, onClear, disabled }: ChoicePillsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const pillId = useId()

  function onKeyDown(e: KeyboardEvent) {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const i = options.findIndex((o) => o.value === value)
    const next = (i + dir + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="flex flex-wrap gap-1.5">
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (value === null && i === 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => (on && onClear ? onClear() : onChange(o.value))}
            className={cn(
              'relative inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors duration-200',
              on ? 'border-ink text-white' : 'border-line-strong bg-surface text-ink-soft hover:border-ink-soft hover:text-ink',
              disabled && 'opacity-60',
            )}
          >
            {on && <motion.span layoutId={pillId} transition={glide} className="absolute inset-[-1px] rounded-full bg-ink" aria-hidden />}
            <span className="relative">{o.label}</span>
            {o.meta && (
              <>
                <span className="sr-only">, </span>
                <span className={cn('relative font-normal transition-colors duration-200', on ? 'text-white/70' : 'text-muted')}>{o.meta}</span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}
