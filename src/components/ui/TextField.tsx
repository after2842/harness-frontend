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
  const { label, hint, error, className, id, hideLabel, ...fieldProps } = props
  const fieldId = id ?? label.toLowerCase().replace(/\s+/g, '-')
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
  const fieldClass = cn(
    'min-h-tap w-full rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-body text-ink placeholder:text-muted',
    error ? 'border-ink' : null,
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
      {props.multiline ? (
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
        <span id={`${fieldId}-hint`} className="mt-1 block text-meta text-muted">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span
          id={`${fieldId}-error`}
          className="mt-1 flex items-start gap-1.5 text-meta text-ink"
        >
          <AlertIcon size={16} />
          <span>{error}</span>
        </span>
      ) : null}
    </label>
  )
}
