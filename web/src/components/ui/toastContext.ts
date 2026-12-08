import { createContext, useContext } from 'react'

export interface ToastInput {
  title: string
  description?: string
  tone?: 'success' | 'info' | 'warn'
  duration?: number
}

export const ToastContext = createContext<{ toast: (t: ToastInput) => void } | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx.toast
}
