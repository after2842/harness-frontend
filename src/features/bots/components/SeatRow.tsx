import { BotAvatar } from './BotAvatar'
import type { Bot } from '@/services/types'
import { cn } from '@/lib/cn'

type SeatRowProps = {
  bots: Bot[]
  joiningBots?: Bot[]
  selectedBotId?: string | null
  speakingBotId?: string | null
  askOnlyBotId?: string | null
  onSelect: (bot: Bot, trigger: HTMLButtonElement) => void
}

export function SeatRow({
  bots,
  joiningBots = [],
  selectedBotId,
  speakingBotId,
  askOnlyBotId,
  onSelect,
}: SeatRowProps) {
  return (
    <div className="overflow-x-auto border-b border-line px-2 pt-4 pb-3">
      <div className="mx-auto flex w-max min-w-full justify-center gap-5">
        {bots.map((bot) => {
          const speaking = speakingBotId === bot.id
          const selected = selectedBotId === bot.id
          const dimmed = Boolean(askOnlyBotId && askOnlyBotId !== bot.id)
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
                  'seat-avatar grid size-14 place-items-center rounded-full',
                  selected ? 'bg-fill' : null,
                  speaking ? 'is-speaking' : null,
                  dimmed ? 'opacity-40' : null,
                )}
                data-personality={bot.personality}
              >
                <BotAvatar look={bot.look} personality={bot.personality} size={44} />
              </span>
              <span
                className={cn(
                  'max-w-20 truncate',
                  speaking ? 'font-bold' : null,
                  dimmed ? 'text-muted' : null,
                )}
              >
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
        {joiningBots.map((bot) => (
          <div
            key={bot.id}
            className="flex min-w-16 flex-col items-center gap-1 text-small font-medium text-muted"
          >
            <span className="grid size-14 place-items-center rounded-full border border-dashed border-line-strong">
              <BotAvatar look={bot.look} personality={bot.personality} size={28} />
            </span>
            <span>Joining</span>
          </div>
        ))}
      </div>
    </div>
  )
}
