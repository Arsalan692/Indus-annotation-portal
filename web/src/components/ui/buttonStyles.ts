import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] border font-medium ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[.97] disabled:active:scale-100'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white border-accent hover:bg-accent-strong hover:border-accent-strong shadow-card disabled:bg-[#9db3e3] disabled:border-[#9db3e3]',
  secondary:
    'bg-surface text-ink border-line-strong hover:border-accent hover:text-accent-strong disabled:text-faint disabled:border-line',
  ghost: 'bg-transparent text-ink-soft border-transparent hover:bg-sunken hover:text-ink disabled:text-faint',
  danger: 'bg-surface text-danger border-[#e3b9b5] hover:bg-danger-soft disabled:text-faint disabled:border-line',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-[15px] gap-2.5',
}

export function buttonClasses({ variant = 'secondary', size = 'md', block, className }: {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  className?: string
} = {}) {
  return cn(BASE, VARIANTS[variant], SIZES[size], block && 'w-full', className)
}
