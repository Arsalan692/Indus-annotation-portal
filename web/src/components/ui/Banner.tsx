import type { ReactNode } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { cn } from '../../lib/cn'

export function Banner({ tone = 'info', title, children, action, className }: {
  tone?: 'info' | 'warn'
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const Icon = tone === 'warn' ? AlertTriangle : Info
  return (
    <div
      role={tone === 'warn' ? 'alert' : 'note'}
      className={cn(
        'flex items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-[13px] leading-relaxed',
        tone === 'warn' ? 'border-warn-line bg-warn-soft text-[#5f3f08]' : 'border-accent-line bg-accent-soft text-[#1d3a78]',
        className,
      )}
    >
      <Icon size={16} className="mt-0.5" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5' : undefined}>{children}</div>}
      </div>
      {action}
    </div>
  )
}
