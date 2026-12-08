import type { ReactNode } from 'react'
import { Hammer } from 'lucide-react'

/** Honest placeholder for parts built in a later phase. */
export function PhaseNote({ phase, children }: { phase: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[var(--radius-control)] border border-dashed border-line-strong bg-sunken/60 px-4 py-3 text-[13px] leading-relaxed text-muted">
      <Hammer size={15} className="mt-0.5 text-faint" aria-hidden />
      <p>
        <span className="font-medium text-ink-soft">{phase}.</span> {children}
      </p>
    </div>
  )
}
