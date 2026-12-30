import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'accent'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-on-ink border-ink hover:opacity-90',
  secondary: 'bg-surface text-ink border-line-strong hover:bg-fill',
  quiet: 'bg-fill text-ink border-transparent hover:bg-line',
  accent: 'bg-accent text-ink border-accent hover:opacity-90',
}

export function Button({
  variant = 'secondary',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-tap items-center justify-center gap-2 rounded-full border px-5 text-small font-medium disabled:cursor-default disabled:opacity-40',
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    />
  )
}
