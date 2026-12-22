import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

export function Spinner({ size = 18, className, label }: { size?: number; className?: string; label?: string }) {
  return (
    <svg
      className={cn('spinner', className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function FullPageSpinner({ label = 'Loading' }: { label?: string }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 8000)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="flex h-full min-h-[50vh] flex-col items-center justify-center gap-4 px-6 text-center text-muted" role="status">
      <div className="flex items-center gap-3">
        <Spinner size={22} />
        <span className="text-sm">{label}…</span>
      </div>
      {slow && (
        <div className="page-enter max-w-xs text-[13px] leading-relaxed">
          <p>This is taking longer than usual. The connection may be slow.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-2 min-h-10 rounded-md px-3 font-medium text-accent-strong hover:underline">
            Reload the page
          </button>
        </div>
      )}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-md', className)} aria-hidden />
}
