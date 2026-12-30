import { useEffect, useMemo, useRef, useState } from 'react'
import { BotAvatar } from '@/features/bots/components/BotAvatar'
import {
  Button,
  IconButton,
  MentionIcon,
  PlayIcon,
  SendIcon,
  StopIcon,
} from '@/components/ui'
import { DISCUSSION_FOLD_MIN_MESSAGES, UNDO_WINDOW_MS } from '@/lib/constants'
import { canStopConversation } from '../model/conversation'
import type { Bot, Decision, Discussion, Table } from '@/services/types'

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
      ? customOpen
        ? 'Ask the table a question'
        : 'Or type your own answer'
      : 'Message the table'

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        className="mt-4 min-h-0 flex-1 overflow-auto pb-4"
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
                expanded={Boolean(expanded[discussion.id])}
                onToggle={() =>
                  setExpanded((current) => ({
                    ...current,
                    [discussion.id]: !current[discussion.id],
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
        className="mb-4 flex items-end gap-1 rounded-[28px] border border-line-strong bg-surface py-1.5 pr-1.5 pl-3 hover:border-muted has-[textarea:focus]:border-ink"
        onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim()) {
            onSend(draft.trim())
            setDraft('')
          }
        }}
      >
        {asked ? (
          <span className="mb-1.5 inline-flex min-h-tap items-center gap-1.5 rounded-full bg-fill px-2">
            <BotAvatar look={asked.look} personality={asked.personality} size={22} />
            <span className="text-small font-medium">{asked.name}</span>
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
          placeholder={composerPlaceholder}
          aria-label={composerPlaceholder}
          className="min-h-tap flex-1 resize-none bg-transparent py-2.5 text-body outline-none"
          onChange={(event) => setDraft(event.target.value)}
        />
        {showStop ? (
          <button
            type="button"
            className="mb-0.5 inline-flex min-h-tap items-center gap-2 rounded-full bg-ink px-4 text-small font-medium text-on-ink"
            onClick={onStop}
          >
            <StopIcon size={16} />
            Stop all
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

function BotLine({ bot, text }: { bot: Bot | undefined; text: string }) {
  return (
    <div className="mb-4 flex gap-3">
      {bot ? (
        <BotAvatar look={bot.look} personality={bot.personality} size={28} />
      ) : null}
      <div className="min-w-0">
        <p className="text-small">
          <b className="font-medium">{bot?.name ?? 'Bot'}</b>
          {bot?.role ? (
            <span className="ml-2 text-meta text-muted">{bot.role}</span>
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
  expanded,
  onToggle,
}: {
  discussion: Discussion
  bots: Map<string, Bot>
  stopped: boolean
  expanded: boolean
  onToggle: () => void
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
  const label = stopped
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

  return (
    <section className="mb-5">
      <button
        type="button"
        className="flex min-h-tap w-full items-center gap-2 text-left text-small font-medium text-muted"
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
        <span className="flex-1">{label}</span>
        {discussion.lines.length > 0 ? (
          <span>
            {discussion.lines.length}
            {canFold ? (expanded ? ' ▴' : ' ▾') : null}
          </span>
        ) : null}
      </button>

      {folded ? (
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
      ) : (
        <div className="mt-2">
          {canFold && discussion.conclusion ? (
            <>
              <p className="font-display text-title">{discussion.conclusion}</p>
              <button
                type="button"
                className="mt-2 text-small text-muted"
                onClick={onToggle}
              >
                Show {Math.max(0, discussion.lines.length - 3)} earlier
              </button>
            </>
          ) : null}
          {discussion.lines.map((line, lineIndex) => {
            const latest = live && lineIndex === discussion.lines.length - 1
            return (
              <div
                key={`${discussion.id}-${lineIndex}`}
                className={latest ? 'rounded-md bg-fill px-2 py-1' : undefined}
              >
                <BotLine bot={bots.get(line.botId)} text={line.text} />
              </div>
            )
          })}
        </div>
      )}

    </section>
  )
}

function DecisionBlock({
  decision,
  bots,
  customOpen,
  customText,
  onCustomOpen,
  onCustomText,
  onChoose,
  onCustom,
}: {
  decision: Decision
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

  if (settled) {
    return (
      <section className="mb-4 rounded-md bg-fill px-4 py-3">
        <p className="font-medium">
          {chosen?.title ?? customChoice ?? 'Your choice'}
        </p>
        <p className="text-small text-muted">
          You chose this
          {chosen ? ` · ${chosen.detail}` : ''}
        </p>
      </section>
    )
  }

  return (
    <section className="mb-4">
      <p className="flex items-center gap-2 text-small font-bold">
        <span className="size-2.5 rounded-full bg-ink shadow-[0_0_0_3px_var(--accent)]" />
        Your call
      </p>
      <h2 className="mt-2 font-display text-title">{decision.question}</h2>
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
            <div
              key={option.id}
              className="flex items-center gap-3 rounded-md border border-line-strong bg-surface px-4 py-3.5"
            >
              <div className="min-w-0 flex-1">
                <p>
                  <b className="font-medium">{option.title}</b>
                  <span className="ml-2 text-small text-muted">{option.detail}</span>
                </p>
                <p className="mt-1 flex items-start gap-2 text-small">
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
              <Button onClick={() => onChoose(option.id)}>Choose</Button>
            </div>
          )
        })}
        <div className="rounded-md border border-line-strong p-3">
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
            >
              <p className="font-medium">Something else</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  value={customText}
                  onChange={(event) => onCustomText(event.target.value)}
                  placeholder="Type your own answer"
                  aria-label="Something else"
                  className="min-h-tap min-w-0 flex-1 rounded-md border border-line-strong px-3"
                />
                <Button type="button" variant="ghost" onClick={() => onCustomOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={!customText.trim()}>
                  Choose
                </Button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="min-h-tap w-full text-left font-medium"
              onClick={() => onCustomOpen(true)}
            >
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
        className="min-h-tap px-2 font-medium text-accent"
        onClick={onUndo}
      >
        Undo
      </button>
    </div>
  )
}
