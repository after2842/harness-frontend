import { BotAvatar } from './BotAvatar'
import type { Bot } from '@/services/types'
import { cn } from '@/lib/cn'

type SeatRowProps = {
  bots: Bot[]
  selectedBotId?: string | null
  speakingBotId?: string | null
  onSelect: (bot: Bot, trigger: HTMLButtonElement) => void
}

export function SeatRow({
  bots,
  selectedBotId,
  speakingBotId,
  onSelect,
}: SeatRowProps) {
  return (
    <div className="flex justify-center gap-5 overflow-x-auto border-b border-line px-2 py-3">
      {bots.map((bot) => {
        const speaking = speakingBotId === bot.id
        const selected = selectedBotId === bot.id
        return (
          <button
            key={bot.id}
            type="button"
            className="flex min-w-16 flex-col items-center gap-1 text-small font-medium"
            aria-haspopup="menu"
            aria-expanded={selected}
            onClick={(event) => onSelect(bot, event.currentTarget)}
          >
            <span
              className={cn(
                'grid size-14 place-items-center rounded-full',
                selected ? 'bg-fill' : null,
                speaking ? '-translate-y-1.5' : null,
              )}
            >
              <BotAvatar
                look={bot.look}
                personality={bot.personality}
                size={44}
                title={bot.name}
              />
            </span>
            <span className={cn('max-w-20 truncate', speaking ? 'font-bold' : null)}>
              {bot.name}
              {speaking ? (
                <span className="ml-1 inline-flex gap-0.5" aria-hidden="true">
                  <i className="size-1 rounded-full bg-ink animate-typing-dot" />
                  <i className="size-1 rounded-full bg-ink animate-typing-dot [animation-delay:150ms]" />
                  <i className="size-1 rounded-full bg-ink animate-typing-dot [animation-delay:300ms]" />
                </span>
              ) : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}
