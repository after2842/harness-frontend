import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  children: ReactNode
  tone?: 'plain' | 'send' | 'stop'
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    { label, className, type = 'button', tone = 'plain', children, ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        className={cn(
          'inline-grid size-tap place-items-center rounded-full transition-colors duration-120 ease-soft motion-reduce:transition-none',
          tone === 'send'
            ? 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed'
            : tone === 'stop'
              ? 'bg-ink text-on-ink hover:bg-ink-hover active:bg-ink-pressed'
              : 'bg-transparent text-ink hover:bg-fill active:bg-fill-hover aria-expanded:bg-fill',
          tone === 'plain'
            ? 'disabled:bg-transparent disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
            : 'disabled:cursor-not-allowed disabled:bg-fill disabled:text-muted disabled:hover:bg-fill',
          className,
        )}
        {...props}
      >
        {children}
      </button>
    )
  },
)
