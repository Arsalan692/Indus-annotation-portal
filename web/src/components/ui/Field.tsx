import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

const control =
  'w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-faint ' +
  'transition-[border-color,box-shadow] duration-150 hover:border-[#aab3bb] ' +
  'focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15 aria-[invalid=true]:border-danger'

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: ReactNode
  error?: string
}

export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField({ label, hint, error, className, id, ...rest }, ref) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${inputId}-desc` : undefined}
        className={cn(control, 'h-11')}
        {...rest}
      />
      {(hint || error) && (
        <p id={`${inputId}-desc`} className={cn('mt-1.5 text-xs', error ? 'text-danger' : 'text-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
})

interface AreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  hint?: ReactNode
}

export function TextArea({ label, hint, className, id, ...rest }: AreaProps) {
  const autoId = useId()
  const areaId = id ?? autoId
  return (
    <div className={className}>
      <label htmlFor={areaId} className="mb-1.5 block text-[13px] font-medium text-ink">
        {label}
      </label>
      <textarea id={areaId} className={cn(control, 'min-h-20 resize-y py-2.5 leading-relaxed')} {...rest} />
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  )
}
