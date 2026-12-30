import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  initialFocus?: 'cancel' | 'first'
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  initialFocus = 'first',
}: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <DialogPrimitive.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 w-[min(370px,90vw)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line-strong bg-surface p-6 text-ink',
          )}
          onOpenAutoFocus={(event) => {
            if (initialFocus !== 'cancel') {
              return
            }
            const root = event.currentTarget
            if (!(root instanceof HTMLElement)) {
              return
            }
            const cancel = [...root.querySelectorAll('button')].find(
              (button) => button.textContent === 'Cancel',
            )
            if (cancel) {
              event.preventDefault()
              cancel.focus()
            }
          }}
        >
          <DialogPrimitive.Title className="font-display text-title">
            {title}
          </DialogPrimitive.Title>
          {description ? (
            <DialogPrimitive.Description className="mt-1.5 text-muted">
              {description}
            </DialogPrimitive.Description>
          ) : null}
          {children ? <div className="mt-5">{children}</div> : null}
          {footer ? (
            <div className="mt-5 flex justify-end gap-2" data-dialog-footer="">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
