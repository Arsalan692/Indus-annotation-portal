import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { glide } from '../../lib/motion'

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
  /** Short extra text under the label, e.g. "1:80". */
  hint?: ReactNode
  disabled?: boolean
}

interface SegmentedProps<T extends string> {
  label: string
  options: SegmentOption<T>[]
  value: T | null
  onChange: (value: T) => void
  size?: 'md' | 'lg'
  /** Stretch options to fill the row. */
  block?: boolean
  className?: string
}

/**
 * A single-choice group (radio semantics) whose highlight glides to the chosen option.
 * Arrow keys move and select, like native radios. Nothing is selected until the user chooses.
 */
export function Segmented<T extends string>({ label, options, value, onChange, size = 'md', block, className }: SegmentedProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const thumbId = useId()
  const enabled = options.filter((o) => !o.disabled)

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']
    if (!keys.includes(e.key) || enabled.length === 0) return
    e.preventDefault()
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const current = enabled.findIndex((o) => o.value === value)
    const next = enabled[(current + dir + enabled.length) % enabled.length]
    onChange(next.value)
    refs.current[options.indexOf(next)]?.focus()
  }

  const selectedIndex = options.findIndex((o) => o.value === value && !o.disabled)
  const focusIndex = selectedIndex >= 0 ? selectedIndex : options.findIndex((o) => !o.disabled)

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex gap-[3px] rounded-[var(--radius-control)] border border-line-strong bg-sunken p-[3px]',
        block && 'flex w-full',
        className,
      )}
    >
      {options.map((o, i) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={o.disabled}
            tabIndex={i === focusIndex ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative flex flex-col items-center justify-center rounded-[6px] px-3 font-medium leading-tight',
              'transition-colors duration-200',
              size === 'md' ? 'min-h-9 text-[13px]' : 'min-h-11 text-sm',
              block && 'flex-1',
              selected ? 'text-ink' : 'text-ink-soft hover:text-ink',
              o.disabled && 'opacity-45',
            )}
          >
            {selected && (
              <motion.span
                layoutId={thumbId}
                transition={glide}
                className="absolute inset-0 rounded-[6px] bg-surface shadow-[0_1px_2px_rgb(20_33_61/.14),0_0_0_1.5px_var(--color-ink)]"
                aria-hidden
              />
            )}
            <span className="relative">{o.label}</span>
            {o.hint && (
              <>
                <span className="sr-only">, </span>
                <span className={cn('relative text-[11px] font-normal transition-colors duration-200', selected ? 'text-ink-soft' : 'text-muted')}>
                  {o.hint}
                </span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}
