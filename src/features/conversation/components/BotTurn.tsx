import { useState } from 'react'
import { BotAvatar, botRoleLabel } from '@/features/bots'
import {
  AlertIcon,
  CheckIcon,
  DocIcon,
  DownIcon,
  SearchIcon,
} from '@/components/ui'
import {
  finishedToolLine,
  formatWorkedLabel,
  hasWorkParts,
  reasoningSummary,
  toolFailureMessage,
  toolParts,
  visibleStepLines,
  workDurationMs,
  workStepCount,
  workingSteps,
  type StepIcon,
} from '../model/botWork'
import { botMessageText } from '../model/messageParts'
import type { Bot, MessagePart } from '@/services/types'

type BotTurnProps = {
  bot: Bot | undefined
  message: {
    id: string
    text: string
    parts: MessagePart[]
    stopped?: boolean
    workDurationMs?: number
  }
  working: boolean
  concurrentBots: boolean
  expanded: boolean
  onToggle: () => void
  badge?: string
}

function StepGlyph({ icon }: { icon: StepIcon }) {
  if (icon === 'search') {
    return <SearchIcon size={14} />
  }
  if (icon === 'read') {
    return <DocIcon size={14} />
  }
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      <i className="size-1 rounded-full bg-muted" />
      <i className="size-1 rounded-full bg-muted" />
      <i className="size-1 rounded-full bg-muted" />
    </span>
  )
}

function WorkingSteps({
  parts,
  concurrentBots,
}: {
  parts: MessagePart[]
  concurrentBots: boolean
}) {
  const visible = visibleStepLines(workingSteps(parts), concurrentBots)
  if (visible.lines.length === 0) {
    return (
      <p className="mt-1 flex items-center gap-2 text-small text-muted">
        <StepGlyph icon="thinking" />
        <span className="work-shimmer">Thinking…</span>
      </p>
    )
  }
  return (
    <div className="mt-1">
      {visible.moreCount > 0 ? (
        <p className="text-small text-muted">+{visible.moreCount} more</p>
      ) : null}
      {visible.lines.map((line) => (
        <p key={line.id} className="flex items-center gap-2 text-small text-muted">
          <StepGlyph icon={line.icon} />
          <span className={line.active ? 'work-shimmer' : undefined}>{line.text}</span>
        </p>
      ))}
    </div>
  )
}

function WorkPanel({ parts }: { parts: MessagePart[] }) {
  const summary = reasoningSummary(parts)
  const [showAll, setShowAll] = useState(false)
  const tools = toolParts(parts)
  return (
    <div className="mt-2 rounded-md bg-fill px-3 py-2">
      {summary ? (
        <div>
          <p
            className={
              showAll
                ? 'text-small text-muted break-words whitespace-pre-wrap'
                : 'line-clamp-3 text-small text-muted break-words whitespace-pre-wrap'
            }
          >
            {summary}
          </p>
          {summary.length > 140 && !showAll ? (
            <button
              type="button"
              className="mt-1 min-h-tap text-small text-muted"
              onClick={() => setShowAll(true)}
            >
              Show more
            </button>
          ) : null}
        </div>
      ) : null}
      {tools.map((tool) => (
        <p key={tool.id} className="mt-1 text-small text-muted break-words">
          {finishedToolLine(tool)}
        </p>
      ))}
    </div>
  )
}

export function BotTurn({
  bot,
  message,
  working,
  concurrentBots,
  expanded,
  onToggle,
  badge,
}: BotTurnProps) {
  const text = botMessageText(message)
  const showWork = hasWorkParts(message.parts)
  const failure = toolFailureMessage(message.parts)
  const label = formatWorkedLabel(
    workDurationMs(message.parts, message.workDurationMs),
    workStepCount(message.parts),
  )

  return (
    <div
      className="mb-4 flex gap-3"
      aria-busy={working ? true : undefined}
      data-bot-turn={message.id}
    >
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
        {working ? (
          <WorkingSteps parts={message.parts} concurrentBots={concurrentBots} />
        ) : null}
        {!working && showWork ? (
          <div className="mt-1">
            <button
              type="button"
              className="flex min-h-tap w-full items-center gap-2 text-left text-small text-muted"
              aria-expanded={expanded}
              onClick={onToggle}
            >
              <CheckIcon size={14} />
              <span>{label}</span>
              <span aria-hidden="true" className={expanded ? 'rotate-180' : undefined}>
                <DownIcon size={14} />
              </span>
            </button>
            {failure ? (
              <button
                type="button"
                className="flex min-h-tap w-full items-center gap-2 text-left text-small text-muted"
                aria-expanded={expanded}
                onClick={onToggle}
              >
                <AlertIcon size={14} />
                <span>{failure}</span>
              </button>
            ) : null}
            {expanded ? <WorkPanel parts={message.parts} /> : null}
          </div>
        ) : null}
        {text ? (
          <p className="mt-0.5 break-words whitespace-pre-wrap">{text}</p>
        ) : null}
        {message.stopped ? (
          <p className="mt-1 text-small text-muted">Stopped</p>
        ) : null}
      </div>
    </div>
  )
}
