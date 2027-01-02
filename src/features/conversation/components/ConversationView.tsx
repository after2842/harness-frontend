import { useEffect, useMemo, useRef, useState } from 'react'
import { BotAvatar } from '@/features/bots'
import {
  Button,
  IconButton,
  MentionIcon,
  PlayIcon,
  PlusIcon,
  SendIcon,
  StopIcon,
} from '@/components/ui'
import { DISCUSSION_FOLD_MIN_MESSAGES, UNDO_WINDOW_MS } from '@/lib/constants'
import { canStopConversation } from '../model/conversation'
import { FACT_CHIPS } from '@/services/mock/scenarios'
import type { Bot, Decision, DecisionPlan, Discussion, Table } from '@/services/types'

type ConversationViewProps = {
  table: Table
  bots: Bot[]
  onSend: (text: string) => void
  onStop: () => void
  onResume: () => void
  onChoose: (optionId: string) => void
  onCustom: (text: string) => void
  onUndo: () => void
  onPauseUndo: () => void
  onResumeUndo: () => void
  onClearAskOnly: () => void
}

export function ConversationView({
  table,
  bots,
  onSend,
  onStop,
  onResume,
  onChoose,
  onCustom,
  onUndo,
  onPauseUndo,
  onResumeUndo,
  onClearAskOnly,
}: ConversationViewProps) {
  const conversation = table.conversation
  const botById = useMemo(
    () => new Map(bots.map((bot) => [bot.id, bot])),
    [bots],
  )
  const [draft, setDraft] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [customOpen, setCustomOpen] = useState(false)
  const [customText, setCustomText] = useState('')
  const [followLatest, setFollowLatest] = useState(true)
  const [showEarlier, setShowEarlier] = useState<Record<string, boolean>>({})
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = scroller.current
    if (node && followLatest) {
      node.scrollTop = node.scrollHeight
    }
  }, [
    conversation.timeline.length,
    conversation.discussions,
    conversation.decision?.status,
    followLatest,
  ])

  const asked = conversation.askOnlyBotId
    ? botById.get(conversation.askOnlyBotId)
    : undefined
  const showStop =
    canStopConversation(conversation) && draft.trim().length === 0
  const pending = conversation.decision?.status === 'pending'
  const decisionOpen = conversation.decision?.status === 'open'
  const composerPlaceholder = asked
    ? `Ask ${asked.name}`
    : decisionOpen
      ? 'Ask the table a question'
      : 'Message the table'
  const decisionVisible = Boolean(conversation.decision)
  const nextTurn = conversation.pendingTurns[0]
  const liveDiscussion = Object.values(conversation.discussions).some(
    (discussion) => discussion.status === 'live',
  )
  const typingBot =
    !liveDiscussion &&
    conversation.phase !== 'stopped' &&
    (nextTurn?.kind === 'botMessage' || nextTurn?.kind === 'reply')
      ? botById.get(nextTurn.botId)
      : undefined

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
      <div
        ref={scroller}
        className="relative mt-4 min-h-0 flex-1 overflow-auto pb-4"
        onScroll={(event) => {
          const node = event.currentTarget
          const distance = node.scrollHeight - node.scrollTop - node.clientHeight
          setFollowLatest(distance < 48)
        }}
      >
        {conversation.timeline.map((entry, index) => {
          if (entry.kind === 'message') {
            const message = entry.message
            if (message.kind === 'user') {
              return (
                <p
                  key={message.id}
                  className="mb-5 ml-auto max-w-[85%] rounded-[18px] rounded-br-md bg-fill px-4 py-2.5"
                >
                  {message.text}
                </p>
              )
            }
            if (message.kind === 'system') {
              return (
                <p key={message.id} className="mb-4 text-center text-small text-muted">
                  {message.text}
                </p>
              )
            }
            const bot = botById.get(message.botId)
            return (
              <BotLine
                key={message.id}
                bot={bot}
                text={message.text}
              />
            )
          }

          if (entry.kind === 'discussion') {
            const discussion = conversation.discussions[entry.discussionId]
            if (!discussion) {
              return null
            }
            return (
              <DiscussionBlock
                key={discussion.id}
                discussion={discussion}
                bots={botById}
                stopped={conversation.phase === 'stopped'}
                decisionVisible={decisionVisible}
                expanded={Boolean(expanded[discussion.id])}
                showEarlier={Boolean(showEarlier[discussion.id])}
                onToggle={() =>
                  setExpanded((current) => ({
                    ...current,
                    [discussion.id]: !current[discussion.id],
                  }))
                }
                onShowEarlier={() =>
                  setShowEarlier((current) => ({
                    ...current,
                    [discussion.id]: true,
                  }))
                }
              />
            )
          }

          const decision = conversation.decision
          if (!decision || decision.id !== entry.decisionId) {
            return null
          }
          return (
            <DecisionBlock
              key={`${decision.id}-${index}`}
              decision={decision}
              plan={conversation.plan ?? null}
              seatedBotIds={table.botIds}
              bots={botById}
              customOpen={customOpen}
              customText={customText}
              onCustomOpen={setCustomOpen}
              onCustomText={setCustomText}
              onChoose={onChoose}
              onCustom={onCustom}
            />
          )
        })}
        {table.awaitingScenario && conversation.botsArrived ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {FACT_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="inline-flex min-h-tap items-center rounded-full bg-fill px-4 text-small font-medium hover:bg-fill-hover"
                onClick={() => onSend(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
        ) : null}
        {typingBot ? (
          <p className="mb-4 flex items-center gap-3 text-muted">
            <BotAvatar
              look={typingBot.look}
              personality={typingBot.personality}
              size={28}
            />
            <span className="rounded-full bg-fill px-3 py-1 text-small">
              {typingBot.name} is replying
            </span>
          </p>
        ) : null}
        {!followLatest ? (
          <button
            type="button"
            className="sticky bottom-2 mx-auto flex min-h-tap items-center rounded-full bg-ink px-4 text-small font-medium text-on-ink"
            onClick={() => {
              setFollowLatest(true)
              const node = scroller.current
              if (node) {
                node.scrollTop = node.scrollHeight
              }
            }}
          >
            New messages
          </button>
        ) : null}
      </div>

      {pending ? (
        <UndoToast
          expiresAt={conversation.decision?.undoExpiresAt ?? 0}
          onUndo={onUndo}
          onPause={onPauseUndo}
          onResume={onResumeUndo}
        />
      ) : null}

      {conversation.phase === 'stopped' ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2">
          <p className="text-small text-muted">Jump in, or let the bots finish.</p>
          <Button onClick={onResume}>
            <PlayIcon size={16} />
            Resume
          </Button>
        </div>
      ) : null}

      {asked ? (
        <p className="mb-2 text-center text-small text-muted">
          Only {asked.name} will answer. The others can still read along.
        </p>
      ) : null}

      <form
        className="mb-4 flex w-full min-w-0 items-end gap-1 overflow-hidden rounded-[28px] border border-line-strong bg-surface py-1.5 pr-1.5 pl-3 hover:border-muted has-[textarea:focus]:border-ink"
        onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim()) {
            onSend(draft.trim())
            setDraft('')
          }
        }}
      >
        {asked ? (
          <span className="mb-1.5 inline-flex min-h-tap max-w-[42%] min-w-0 items-center gap-1.5 rounded-full bg-fill px-2">
            <BotAvatar look={asked.look} personality={asked.personality} size={22} />
            <span className="truncate text-small font-medium">{asked.name}</span>
            <button
              type="button"
              className="grid size-7 place-items-center rounded-full text-muted hover:bg-fill-hover"
              aria-label={`Stop asking only ${asked.name}`}
              onClick={onClearAskOnly}
            >
              ×
            </button>
          </span>
        ) : (
          <span className="mb-2.5 text-muted" aria-hidden="true">
            <MentionIcon />
          </span>
        )}
        <textarea
          value={draft}
          rows={1}
          cols={1}
          placeholder={composerPlaceholder}
          aria-label={composerPlaceholder}
          className="min-h-tap min-w-0 flex-1 resize-none bg-transparent py-2.5 text-body outline-none"
          onChange={(event) => setDraft(event.target.value)}
        />
        {showStop ? (
          <button
            type="button"
            className="mb-0.5 inline-flex min-h-tap items-center gap-2 rounded-full bg-ink px-4 text-small font-medium text-on-ink"
            aria-label="Stop all"
            onClick={onStop}
          >
            <StopIcon size={16} />
            <span className="md:hidden">Stop</span>
            <span className="hidden md:inline">Stop all</span>
          </button>
        ) : (
          <IconButton
            label="Send"
            tone="send"
            type="submit"
            disabled={!draft.trim()}
          >
            <SendIcon />
          </IconButton>
        )}
      </form>
    </div>
  )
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
              {bot.role.trim() || bot.job}
            </span>
          ) : null}
          {badge ? (
            <span className="ml-auto rounded-full border border-line-strong px-2 text-meta font-bold">
              {badge}
            </span>
          ) : null}
        </p>
        <p className="mt-0.5">{text}</p>
      </div>
    </div>
  )
}

function DiscussionBlock({
  discussion,
  bots,
  stopped,
  decisionVisible,
  expanded,
  showEarlier,
  onToggle,
  onShowEarlier,
}: {
  discussion: Discussion
  bots: Map<string, Bot>
  stopped: boolean
  decisionVisible: boolean
  expanded: boolean
  showEarlier: boolean
  onToggle: () => void
  onShowEarlier: () => void
}) {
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
          <span aria-hidden="true">{expanded ? '▴' : '▾'}</span>
        ) : null}
        {discussion.lines.length > 0 && !compact ? (
          <span className="ml-1">{discussion.lines.length}</span>
        ) : null}
      </button>

      {currentLine ? (
        <p className="mt-2 rounded-md bg-fill px-3 py-2">
          <b className="font-medium">{bots.get(currentLine.botId)?.name}</b>{' '}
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
          {!showEarlier && discussion.lines.length > 3 ? (
            <button
              type="button"
              className="mt-2 mb-3 w-full text-center text-small text-muted"
              onClick={onShowEarlier}
            >
              Show {discussion.lines.length - 3} earlier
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

function DecisionBlock({
  decision,
  plan,
  seatedBotIds,
  bots,
  customOpen,
  customText,
  onCustomOpen,
  onCustomText,
  onChoose,
  onCustom,
}: {
  decision: Decision
  plan: DecisionPlan | null
  seatedBotIds: string[]
  bots: Map<string, Bot>
  customOpen: boolean
  customText: string
  onCustomOpen: (open: boolean) => void
  onCustomText: (text: string) => void
  onChoose: (optionId: string) => void
  onCustom: (text: string) => void
}) {
  const choice = decision.choice
  const chosen =
    choice?.kind === 'option'
      ? decision.options.find((option) => option.id === choice.optionId)
      : undefined
  const customChoice = choice?.kind === 'custom' ? choice.text : null
  const settled = decision.status !== 'open'

  if (settled && plan && decision.status === 'resolved') {
    const dissenter = seatedBotIds.includes(plan.dissentBotId)
      ? bots.get(plan.dissentBotId)
      : undefined
    return (
      <section className="mb-4">
        <p className="text-small text-muted">You chose: {plan.choiceLabel}</p>
        <h2 className="mt-1 font-display text-title">Here’s the plan for that.</h2>
        <ol className="mt-4">
          {plan.steps.map((step, stepIndex) => (
            <li
              key={step.when}
              className="flex items-start gap-3 border-b border-line py-3"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fill text-small font-medium">
                {stepIndex + 1}
              </span>
              <div>
                <p className="text-small text-muted">{step.when}</p>
                <p className="font-medium">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-3 rounded-md bg-fill px-4 py-3">
          <p className="text-small">
            <b className="font-medium">Left out:</b> {plan.leftOut}
          </p>
          {dissenter ? (
            <p className="mt-2 flex items-start gap-2 text-small">
              <BotAvatar
                look={dissenter.look}
                personality={dissenter.personality}
                size={22}
              />
              <span>
                <b className="font-medium">{dissenter.name} disagrees:</b>{' '}
                {plan.dissentText}
              </span>
            </p>
          ) : null}
        </div>
      </section>
    )
  }

  if (settled) {
    return (
      <section className="mb-4 flex items-start gap-3 rounded-md bg-fill px-4 py-3">
        <span aria-hidden="true" className="mt-0.5 text-small">
          ✓
        </span>
        <div>
          <p className="font-medium">
            {chosen?.title ?? customChoice ?? 'Your choice'}
          </p>
          <p className="text-small text-muted">
            You chose this
            {chosen ? ` · ${chosen.detail}` : ''}
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className="mb-4">
      <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-small font-bold">
        <span className="size-2.5 rounded-full bg-accent" />
        Your call
      </p>
      <h2 className="mt-3 font-display text-title">{decision.question}</h2>
      <div className="mt-4 grid gap-2.5">
        {decision.options.map((option) => {
          const backers = option.backerBotIds
            .map((id) => bots.get(id))
            .filter((bot): bot is Bot => Boolean(bot))
          const names = backers.map((bot) => bot.name)
          const who =
            names.length === 0
              ? ''
              : names.length === 1
                ? `${names[0]} backs this.`
                : `${names.slice(0, -1).join(', ')} & ${names.at(-1)} back this.`
          return (
            <button
              key={option.id}
              type="button"
              className="flex w-full min-w-0 items-start gap-3 rounded-md border border-line-strong bg-surface px-4 py-3.5 text-left hover:border-ink"
              onClick={() => onChoose(option.id)}
            >
              <div className="min-w-0 flex-1">
                <p>
                  <b className="font-medium">{option.title}</b>
                  <span className="mt-0.5 block text-small text-muted sm:mt-0 sm:ml-2 sm:inline">
                    {option.detail}
                  </span>
                </p>
                <p className="mt-2 flex items-start gap-2 text-small">
                  <span className="mt-0.5 flex -space-x-1">
                    {backers.map((bot) => (
                      <BotAvatar
                        key={bot.id}
                        look={bot.look}
                        personality={bot.personality}
                        size={18}
                      />
                    ))}
                  </span>
                  <span>
                    <b className="font-medium">{who}</b>{' '}
                    <span className="text-muted">{option.reason}</span>
                  </span>
                </p>
              </div>
              <span className="inline-flex min-h-tap shrink-0 items-center rounded-full border-[1.5px] border-line-strong px-5 text-small font-medium">
                Choose
              </span>
            </button>
          )
        })}
        <div
          className={
            customOpen
              ? 'rounded-md border border-line-strong p-3'
              : 'rounded-md border border-dashed border-line-strong'
          }
        >
          {customOpen ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (customText.trim()) {
                  onCustom(customText.trim())
                  onCustomText('')
                  onCustomOpen(false)
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  onCustomOpen(false)
                }
              }}
            >
              <p className="font-medium">Something else</p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  autoFocus
                  value={customText}
                  onChange={(event) => onCustomText(event.target.value)}
                  placeholder="Type your own answer"
                  aria-label="Something else"
                  className="min-h-tap w-full min-w-0 rounded-md border border-line-strong px-3 sm:flex-1"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => onCustomOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" disabled={!customText.trim()}>
                    Choose
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="flex min-h-tap w-full items-center gap-2 px-4 font-medium"
              onClick={() => onCustomOpen(true)}
            >
              <PlusIcon size={16} />
              Something else
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

function UndoToast({
  expiresAt,
  onUndo,
  onPause,
  onResume,
}: {
  expiresAt: number
  onUndo: () => void
  onPause: () => void
  onResume: () => void
}) {
  const [now, setNow] = useState(() => Date.now())
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) {
      return
    }
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [paused])

  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000))
  if (remaining <= 0 && !paused) {
    return null
  }

  const pause = () => {
    setPaused(true)
    onPause()
  }
  const resume = () => {
    setPaused(false)
    setNow(Date.now())
    onResume()
  }

  return (
    <div
      className="mb-3 ml-auto flex w-fit items-center gap-3 rounded-md bg-ink px-4 py-2 text-on-ink"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <span>Starting in {Math.min(remaining, UNDO_WINDOW_MS / 1000)}s</span>
      <button
        type="button"
        className="min-h-tap px-2 font-medium text-on-ink underline"
        onClick={onUndo}
      >
        Undo
      </button>
    </div>
  )
}
