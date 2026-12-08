import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Standard scrolling page: centred, readable width, consistent padding at every screen size. */
export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <div className={cn('mx-auto w-full px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8', wide ? 'max-w-[1400px]' : 'max-w-[1120px]', className)}>
      {children}
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, actions }: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.16em] text-[#607088]">
            <span className="h-px w-5 bg-accent" aria-hidden /> {eyebrow}
          </p>
        )}
        <h1 className="mt-2 font-display text-[clamp(28px,3.4vw,40px)] leading-[1.1] tracking-[-.025em] text-ink">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
