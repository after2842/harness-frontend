import { useEffect, useRef } from 'react'
import { BotAvatar } from './BotAvatar'
import type { Bot } from '@/services/types'

type BotMenuProps = {
  bot: Bot
  open: boolean
  onOpenChange: (open: boolean) => void
  onAskOnly: () => void
  onReplace: () => void
  onEdit: () => void
  onRemove: () => void
}

export function BotMenu({
  bot,
  open,
  onOpenChange,
  onAskOnly,
  onReplace,
  onEdit,
  onRemove,
}: BotMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false)
      }
    }
    const onPointer = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) {
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onPointer)
    }
  }, [onOpenChange, open])

  if (!open) {
    return null
  }

  return (
    <div
      ref={panelRef}
      role="menu"
      aria-label={`${bot.name} menu`}
      className="absolute top-16 left-1/2 z-20 w-72 -translate-x-1/2 rounded-md border border-line-strong bg-surface p-2 shadow-none"
    >
      <div className="flex gap-3 px-2 py-2">
        <BotAvatar look={bot.look} personality={bot.personality} size={40} />
        <div className="min-w-0">
          <p className="font-display text-[20px]">{bot.name}</p>
          <p className="text-meta text-muted">
            <span className="inline-block max-w-40 truncate align-bottom">
              {bot.role.trim() || bot.job}
            </span>{' '}
            · {bot.personality}
          </p>
          <p className="mt-1 text-small text-muted">{bot.job}</p>
        </div>
      </div>
      <MenuButton label={`Ask only ${bot.name}`} onClick={onAskOnly} />
      <MenuButton label="Replace" onClick={onReplace} />
      <MenuButton label="Edit" onClick={onEdit} />
      <MenuButton label="Remove from table" onClick={onRemove} />
    </div>
  )
}

function MenuButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="flex min-h-tap w-full items-center rounded-sm px-3 text-left text-small hover:bg-fill"
      onClick={onClick}
    >
      {label}
    </button>
  )
}
