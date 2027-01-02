import type { ButtonHTMLAttributes } from 'react'
import { CheckIcon } from './icons'
import { cn } from '@/lib/cn'

type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean
}

export function Chip({
  selected = false,
  className,
  type = 'button',
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-tap items-center gap-1.5 rounded-full px-4 text-small font-medium transition-colors duration-120 ease-soft motion-reduce:transition-none',
        selected
          ? 'bg-ink text-on-ink hover:bg-ink-hover active:bg-ink-pressed'
          : 'bg-fill text-ink hover:bg-fill-hover active:bg-fill-hover active:ring-1 active:ring-inset active:ring-muted',
        'disabled:cursor-not-allowed disabled:bg-fill disabled:text-muted disabled:hover:bg-fill',
        className,
      )}
      {...props}
    >
      {selected ? <CheckIcon size={16} /> : null}
      {children}
    </button>
  )
}
