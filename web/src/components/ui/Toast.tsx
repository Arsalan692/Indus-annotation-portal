import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { ToastContext, type ToastInput } from './toastContext'

interface ToastItem extends Required<Pick<ToastInput, 'tone'>> {
  id: number
  title: string
  description?: string
}

const ICONS = { success: CheckCircle2, info: Info, warn: AlertTriangle }

/** Small notifications, bottom centre on phones, bottom right on larger screens. Announced politely to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), [])

  const toast = useCallback(
    ({ title, description, tone = 'success', duration = 3500 }: ToastInput) => {
      const id = nextId.current++
      setItems((all) => [...all.slice(-2), { id, title, description, tone }])
      window.setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
      >
        {items.map((t) => {
          const Icon = ICONS[t.tone]
          return (
            <div
              key={t.id}
              className="toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 shadow-pop"
            >
              <Icon
                size={18}
                className={cn('mt-0.5', t.tone === 'warn' ? 'text-warn' : t.tone === 'info' ? 'text-accent' : 'text-ink-soft')}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{t.title}</p>
                {t.description && <p className="mt-0.5 text-[13px] text-muted">{t.description}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="rounded p-0.5 text-faint hover:text-ink" aria-label="Dismiss">
                <X size={15} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
