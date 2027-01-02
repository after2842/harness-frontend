import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { AlertIcon } from './icons'
import { cn } from '@/lib/cn'

type SharedProps = {
  label: string
  hint?: string
  error?: string
  hideLabel?: boolean
}

type TextFieldProps = SharedProps &
  InputHTMLAttributes<HTMLInputElement> & {
    multiline?: false
  }

type TextAreaProps = SharedProps &
  TextareaHTMLAttributes<HTMLTextAreaElement> & {
    multiline: true
  }

export function TextField(props: TextFieldProps | TextAreaProps) {
  const { label, hint, error, className, id, hideLabel, multiline, ...fieldProps } =
    props
  const fieldId = id ?? label.toLowerCase().replace(/\s+/g, '-')
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
  const fieldClass = cn(
    'min-h-12 w-full rounded-md border border-line-strong bg-surface px-[15px] py-[11px] text-body text-ink outline-none placeholder:text-muted',
    'hover:border-muted focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--ink)]',
    'disabled:cursor-not-allowed disabled:border-line disabled:bg-fill disabled:text-muted disabled:hover:border-line',
    error
      ? 'border-ink shadow-[inset_0_0_0_1px_var(--ink)] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ink'
      : null,
    className,
  )

  return (
    <label className="block" htmlFor={fieldId}>
      <span
        className={
          hideLabel ? 'sr-only' : 'mb-2 block text-small font-medium text-muted'
        }
      >
        {label}
      </span>
      {multiline ? (
        <textarea
          id={fieldId}
          className={fieldClass}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...(fieldProps as TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <input
          id={fieldId}
          className={fieldClass}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...(fieldProps as InputHTMLAttributes<HTMLInputElement>)}
        />
      )}
      {hint && !error ? (
        <span id={`${fieldId}-hint`} className="mt-1.5 block text-meta text-muted">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span
          id={`${fieldId}-error`}
          className="mt-1.5 flex items-start gap-1.5 text-small font-medium text-ink"
        >
          <AlertIcon size={16} />
          <span>{error}</span>
        </span>
      ) : null}
    </label>
  )
}
