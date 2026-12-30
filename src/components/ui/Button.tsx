import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'accent'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    'border-transparent bg-ink text-on-ink hover:bg-ink-hover active:bg-ink-pressed',
  secondary:
    'border-line-strong bg-transparent text-ink hover:border-muted hover:bg-fill active:border-ink active:bg-fill-hover',
  ghost:
    'border-transparent bg-transparent px-3.5 text-muted hover:bg-fill hover:text-ink active:bg-fill-hover active:text-ink',
  quiet:
    'border-transparent bg-transparent px-3.5 text-muted hover:bg-fill hover:text-ink active:bg-fill-hover active:text-ink',
  accent:
    'border-transparent bg-accent font-bold text-ink hover:bg-accent-hover active:bg-accent-pressed',
}

const DISABLED_CLASS =
  'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-fill disabled:text-muted disabled:hover:bg-fill disabled:active:bg-fill aria-disabled:cursor-not-allowed aria-disabled:border-transparent aria-disabled:bg-fill aria-disabled:text-muted aria-disabled:hover:bg-fill'

const GHOST_DISABLED_CLASS =
  'disabled:bg-transparent disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent aria-disabled:bg-transparent aria-disabled:opacity-60'

export function Button({
  variant = 'secondary',
  className,
  type = 'button',
  disabled,
  ...props
}: ButtonProps) {
  const ghost = variant === 'ghost' || variant === 'quiet'
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex min-h-tap items-center justify-center gap-2 rounded-full border-[1.5px] px-5 text-small font-medium transition-colors duration-120 ease-soft motion-reduce:transition-none',
        VARIANT_CLASS[variant],
        DISABLED_CLASS,
        ghost ? GHOST_DISABLED_CLASS : null,
        className,
      )}
      {...props}
    />
  )
}
