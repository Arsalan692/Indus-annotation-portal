import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'
import { glide } from '../../lib/motion'

interface ToggleChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  /** Small grey text after the label, e.g. an AC code. */
  meta?: ReactNode
  size?: 'sm' | 'md'
}

/** An on/off tick used for multi-select options (patterns). The tick pops in when chosen. */
export function ToggleChip({ pressed, onPressedChange, meta, size = 'md', className, children, ...rest }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        'group relative inline-flex items-center gap-2 rounded-[var(--radius-control)] border text-left font-medium',
        'transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[.97]',
        size === 'md' ? 'min-h-10 px-3 text-[13px]' : 'min-h-8 px-2.5 text-xs',
        pressed
          ? 'border-accent bg-accent-soft text-accent-strong shadow-[inset_0_0_0_1px_var(--color-accent)]'
          : 'border-line-strong bg-surface text-ink-soft hover:border-accent hover:text-ink',
        className,
      )}
      {...rest}
    >
      <span
        className={cn(
          'flex size-4 items-center justify-center rounded-[4px] border transition-colors duration-200',
          pressed ? 'border-accent bg-accent text-white' : 'border-line-strong bg-surface group-hover:border-accent',
        )}
        aria-hidden
      >
        <AnimatePresence initial={false}>
          {pressed && (
            <motion.span
              key="tick"
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.3, opacity: 0 }}
              transition={glide}
              className="flex"
            >
              <Check size={12} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span>{children}</span>
      {meta && (
        <>
          <span className="sr-only">, </span>
          <span className={cn('shrink-0 whitespace-nowrap font-normal transition-colors duration-200', pressed ? 'text-accent' : 'text-muted')}>{meta}</span>
        </>
      )}
    </button>
  )
}
