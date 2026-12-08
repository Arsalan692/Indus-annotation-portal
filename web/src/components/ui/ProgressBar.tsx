import { cn } from '../../lib/cn'

interface ProgressBarProps {
  value: number
  max: number
  label: string
  /** Optional second, lighter segment (e.g. "done by you" inside "done by team"). */
  inner?: number
  className?: string
}

export function ProgressBar({ value, max, label, inner, className }: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const innerPct = max > 0 && inner !== undefined ? Math.min(pct, (inner / max) * 100) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('relative h-2 overflow-hidden rounded-full bg-sunken ring-1 ring-inset ring-line', className)}
    >
      <div className="absolute inset-y-0 left-0 rounded-full bg-[#9cb6ea] transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
      {inner !== undefined && (
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${innerPct}%` }} />
      )}
    </div>
  )
}
