import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean
}

export function Chip({
  selected = false,
  className,
  type = 'button',
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-tap items-center rounded-full px-4 text-small font-medium',
        selected ? 'bg-ink text-on-ink' : 'bg-fill text-ink hover:bg-line',
        className,
      )}
      {...props}
    />
  )
}
