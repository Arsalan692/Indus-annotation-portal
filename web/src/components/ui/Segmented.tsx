import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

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
 * A single-choice group (radio semantics). Arrow keys move and select, like native radios.
 * Nothing is selected until the user chooses (value null), so answers are never pre-filled.
 */
export function Segmented<T extends string>({ label, options, value, onChange, size = 'md', block, className }: SegmentedProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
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

  const focusIndex = Math.max(0, options.findIndex((o) => o.value === value && !o.disabled))

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('inline-flex rounded-[var(--radius-control)] border border-line-strong bg-sunken p-[3px] gap-[3px]', block && 'flex w-full', className)}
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
            tabIndex={i === (value === null ? options.findIndex((x) => !x.disabled) : focusIndex) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex flex-col items-center justify-center rounded-[6px] px-3 font-medium leading-tight',
              'transition-[background-color,color,box-shadow] duration-150',
              size === 'md' ? 'min-h-9 text-[13px]' : 'min-h-11 text-sm',
              block && 'flex-1',
              selected
                ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(20_33_61/.12),inset_0_0_0_1.5px_var(--color-ink)]'
                : 'text-ink-soft hover:bg-surface/70 hover:text-ink',
              o.disabled && 'opacity-45 hover:bg-transparent',
            )}
          >
            <span>{o.label}</span>
            {o.hint && <span className={cn('text-[11px] font-normal', selected ? 'text-ink-soft' : 'text-muted')}>{o.hint}</span>}
          </button>
        )
      })}
    </div>
  )
}
