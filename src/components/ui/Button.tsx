import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'accent'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'border-ink bg-ink text-on-ink hover:border-ink-hover hover:bg-ink-hover',
  secondary: 'border-line-strong bg-surface text-ink hover:bg-fill',
  quiet: 'border-transparent bg-fill text-ink hover:bg-line',
  accent: 'border-accent bg-accent text-ink hover:opacity-90',
}

export function Button({
  variant = 'secondary',
  className,
  type = 'button',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex min-h-tap items-center justify-center gap-2 rounded-full border px-5 text-small font-medium transition-colors duration-120 disabled:cursor-default disabled:border-fill disabled:bg-fill disabled:text-disabled disabled:hover:bg-fill',
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    />
  )
}
