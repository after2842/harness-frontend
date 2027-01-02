import { BotAvatar, botRoleLabel } from '@/features/bots'
import { DownIcon } from '@/components/ui'
import { DISCUSSION_FOLD_MIN_MESSAGES } from '@/lib/constants'
import type { Bot, Discussion } from '@/services/types'

type DiscussionBlockProps = {
  discussion: Discussion
  bots: Map<string, Bot>
  stopped: boolean
  decisionVisible: boolean
  expanded: boolean
  showEarlier: boolean
  onToggle: () => void
  onShowEarlier: () => void
}

function BotLine({
  bot,
  text,
  badge,
}: {
  bot: Bot | undefined
  text: string
  badge?: string
}) {
  return (
    <div className="mb-4 flex gap-3">
      {bot ? (
        <BotAvatar look={bot.look} personality={bot.personality} size={28} />
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 text-small">
          <b className="font-medium">{bot?.name ?? 'Bot'}</b>
          {bot ? (
            <span className="inline-block max-w-48 truncate text-meta text-muted">
              {botRoleLabel(bot)}
            </span>
          ) : null}
          {badge ? (
            <span className="ml-auto rounded-full border border-line-strong px-2 text-meta font-bold">
              {badge}
            </span>
          ) : null}
        </p>
        <p className="mt-0.5 break-words whitespace-pre-wrap">{text}</p>
      </div>
    </div>
  )
}

export function DiscussionBlock({
  discussion,
  bots,
  stopped,
  decisionVisible,
  expanded,
  showEarlier,
  onToggle,
  onShowEarlier,
}: DiscussionBlockProps) {
  const participants = discussion.participantBotIds
    .map((id) => bots.get(id))
    .filter((bot): bot is Bot => Boolean(bot))
  const canFold =
    discussion.status === 'complete' &&
    discussion.lines.length >= DISCUSSION_FOLD_MIN_MESSAGES
  const folded = canFold && !expanded
  const live = discussion.status === 'live'
  const count = participants.length || discussion.lines.length
  const compact = decisionVisible && canFold
  const label = compact
    ? `See all ${discussion.lines.length} messages`
    : stopped
      ? 'Discussion stopped'
      : live
        ? `${count} bots discussing`
        : `${count} bots discussed this`

  if (!canFold && !live && !stopped) {
    return (
      <div className="mb-4">
        {discussion.lines.map((line, lineIndex) => (
          <BotLine
            key={`${discussion.id}-${lineIndex}`}
            bot={bots.get(line.botId)}
            text={line.text}
          />
        ))}
      </div>
    )
  }

  const currentLine = live ? discussion.lines.at(-1) : undefined
  const stoppedLines = stopped && !expanded ? discussion.lines : []

  return (
    <section className="mb-5">
      <button
        type="button"
        className="inline-flex min-h-tap max-w-full items-center gap-2 text-left text-small font-medium text-muted"
        onClick={canFold ? onToggle : undefined}
        aria-expanded={canFold ? expanded : undefined}
      >
        <span className="flex -space-x-1">
          {participants.slice(0, 3).map((bot) => (
            <BotAvatar
              key={bot.id}
              look={bot.look}
              personality={bot.personality}
              size={22}
            />
          ))}
        </span>
        <span>{label}</span>
        {canFold ? (
          <span
            aria-hidden="true"
            className={expanded ? 'rotate-180' : undefined}
          >
            <DownIcon size={16} />
          </span>
        ) : null}
      </button>

      {currentLine ? (
        <p className="mt-2 rounded-md bg-fill px-3 py-2 break-words whitespace-pre-wrap">
          <b className="font-medium">{bots.get(currentLine.botId)?.name}</b>
          {': '}
          {currentLine.text}
        </p>
      ) : null}
      {stoppedLines.map((line, lineIndex) => (
        <BotLine
          key={`${discussion.id}-stopped-${lineIndex}`}
          bot={bots.get(line.botId)}
          text={line.text}
        />
      ))}

      {folded && !compact ? (
        <>
          {discussion.conclusion ? (
            <p className="mt-2 font-display text-title">{discussion.conclusion}</p>
          ) : null}
          {discussion.dissent ? (
            <p className="mt-2 flex gap-2 text-small">
              {bots.get(discussion.dissent.botId) ? (
                <BotAvatar
                  look={bots.get(discussion.dissent.botId)!.look}
                  personality={bots.get(discussion.dissent.botId)!.personality}
                  size={22}
                />
              ) : null}
              <span>
                <b className="font-medium">
                  {bots.get(discussion.dissent.botId)?.name} disagrees.
                </b>{' '}
                <span className="text-muted">{discussion.dissent.reason}</span>
              </span>
            </p>
          ) : null}
        </>
      ) : null}

      {expanded && canFold ? (
        <div className="mt-2">
          {discussion.conclusion && !decisionVisible ? (
            <p className="font-display text-title">{discussion.conclusion}</p>
          ) : null}
          {discussion.lines.length > 3 ? (
            <button
              type="button"
              className="mt-2 mb-3 flex min-h-tap w-full items-center justify-center text-center text-small text-muted"
              onClick={onShowEarlier}
            >
              {showEarlier
                ? 'Hide earlier messages'
                : `Show ${discussion.lines.length - 3} earlier`}
            </button>
          ) : null}
          {(showEarlier ? discussion.lines : discussion.lines.slice(-3)).map(
            (line, lineIndex, visible) => {
              const absoluteIndex = showEarlier
                ? lineIndex
                : discussion.lines.length - visible.length + lineIndex
              const dissenter =
                discussion.dissent?.botId === line.botId &&
                absoluteIndex === discussion.lines.length - 1
              return (
                <div
                  key={`${discussion.id}-${absoluteIndex}`}
                  className={
                    dissenter
                      ? 'rounded-md border-l-2 border-ink bg-fill px-2 py-1'
                      : undefined
                  }
                >
                  <BotLine
                    bot={bots.get(line.botId)}
                    text={line.text}
                    badge={dissenter ? 'Disagrees' : undefined}
                  />
                </div>
              )
            },
          )}
        </div>
      ) : null}
    </section>
  )
}

export { BotLine }
