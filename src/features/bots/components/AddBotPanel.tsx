import { BotAvatar } from './BotAvatar'
import { Button } from '@/components/ui'
import { MAX_BOTS_PER_TABLE } from '../model/constants'
import type { Bot, TableListItem } from '@/services/types'

type AddBotPanelProps = {
  bots: Bot[]
  seatedBotIds: string[]
  tables: TableListItem[]
  replaceBotId?: string | null
  onAdd: (botId: string) => void
  onCreate: () => void
  onClose: () => void
}

export function AddBotPanel({
  bots,
  seatedBotIds,
  tables,
  replaceBotId,
  onAdd,
  onCreate,
  onClose,
}: AddBotPanelProps) {
  const available = bots.filter((bot) => !seatedBotIds.includes(bot.id))
  const atLimit = seatedBotIds.length >= MAX_BOTS_PER_TABLE && !replaceBotId
  const leaving = bots.find((bot) => bot.id === replaceBotId)

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-title">
          {leaving ? `Replace ${leaving.name}` : 'Add a bot'}
        </h2>
        <button type="button" className="min-h-tap px-2 text-small" onClick={onClose}>
          Close
        </button>
      </div>
      {leaving ? (
        <p className="mb-4 text-small text-muted">
          {leaving.name} is leaving this table. Who takes {leaving.name}’s seat?
        </p>
      ) : null}
      {atLimit ? (
        <p id="add-bot-limit" className="mb-4 text-small">
          This table already has {MAX_BOTS_PER_TABLE} bots.
        </p>
      ) : (
        <Button className="mb-4 w-full" onClick={onCreate}>
          Create a new bot
        </Button>
      )}
      <p className="mb-2 text-meta font-bold text-muted">Your bots</p>
      <ul className="min-h-0 flex-1 overflow-auto">
        {available.map((bot) => {
          const tableNames = tables
            .filter((table) => table.botIds.includes(bot.id))
            .map((table) => table.title)
          return (
            <li key={bot.id}>
              <button
                type="button"
                className="flex min-h-tap w-full items-center gap-3 border-b border-line py-3 text-left"
                aria-disabled={atLimit}
                aria-describedby={atLimit ? 'add-bot-limit' : undefined}
                onClick={() => {
                  if (!atLimit) {
                    onAdd(bot.id)
                  }
                }}
              >
                <BotAvatar look={bot.look} personality={bot.personality} size={36} />
                <span className="min-w-0 flex-1">
                  <b className="block font-medium">{bot.name}</b>
                  <span className="block truncate text-small text-muted">
                    {bot.role.trim() || bot.job}
                    {tableNames[0] ? ` · ${tableNames[0]}` : ''}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {leaving ? (
        <p className="pt-3 text-center text-small text-muted">
          {leaving.name}’s messages stay in this conversation.
        </p>
      ) : null}
    </div>
  )
}
