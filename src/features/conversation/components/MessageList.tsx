import { useEffect, useMemo, useRef, useState } from 'react'
import { BotAvatar } from '@/features/bots'
import { Chip } from '@/components/ui'
import { DecisionBlock } from '@/features/decisions'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { DiscussionBlock } from './DiscussionBlock'
import { BotTurn } from './BotTurn'
import { botMessageText } from '../model/messageParts'
import { streamMessageText } from '../model/streamReducer'
import type { Bot, ConversationState, Table, TimelineEntry } from '@/services/types'

function existingBotMessageIds(timeline: TimelineEntry[]): Set<string> {
  return new Set(
    timeline.flatMap((entry) =>
      entry.kind === 'message' && entry.message.kind === 'bot'
        ? [entry.message.id]
        : [],
    ),
  )
}

function conversationContentKey(conversation: ConversationState): string {
  const discussionLines = Object.values(conversation.discussions).reduce(
    (count, discussion) => count + discussion.lines.length,
    0,
  )
  return `${conversation.timeline.length}:${discussionLines}`
}

function latestUserMessageId(timeline: TimelineEntry[]): string | null {
  for (let index = timeline.length - 1; index >= 0; index -= 1) {
    const entry = timeline[index]
    if (entry?.kind === 'message' && entry.message.kind === 'user') {
      return entry.message.id
    }
  }
  return null
}

const YOUR_CALL_SCROLL_MARGIN = 12

function scrollYourCallUnderSeatRow(scroller: HTMLElement): boolean {
  const yourCall = scroller.querySelector<HTMLElement>('[data-your-call]')
  if (!yourCall) {
    return false
  }
  const scrollerBox = scroller.getBoundingClientRect()
  const callBox = yourCall.getBoundingClientRect()
  scroller.scrollTop += callBox.top - scrollerBox.top - YOUR_CALL_SCROLL_MARGIN
  return true
}

type MessageListProps = {
  table: Table
  bots: Bot[]
  customOpen: boolean
  customText: string
  onCustomOpen: (open: boolean) => void
  onCustomText: (text: string) => void
  onSend: (text: string) => void
  onChoose: (optionId: string) => void
  onCustom: (text: string) => void
}

export function MessageList({
  table,
  bots,
  customOpen,
  customText,
  onCustomOpen,
  onCustomText,
  onSend,
  onChoose,
  onCustom,
}: MessageListProps) {
  const conversation = table.conversation
  const botById = useMemo(() => new Map(bots.map((bot) => [bot.id, bot])), [bots])
  const streamTable = useRoundtableStore((state) => state.streamTables[table.id])
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [openWork, setOpenWork] = useState<Record<string, boolean>>({})
  const [followLatest, setFollowLatest] = useState(true)
  const [showEarlier, setShowEarlier] = useState<Record<string, boolean>>({})
  const [hasUnseen, setHasUnseen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const seenContent = useRef(conversationContentKey(conversation))
  const announcedIds = useRef(existingBotMessageIds(conversation.timeline))
  const previousDecision = useRef(
    conversation.decision
      ? `${conversation.decision.id}-${conversation.decision.status}`
      : null,
  )
  const previousDecisionStatus = useRef(conversation.decision?.status ?? null)
  const openedWithDecision = useRef(conversation.decision?.status === 'open')
  const seenUserMessageId = useRef(latestUserMessageId(conversation.timeline))
  const revealSentMessage = useRef(false)

  useEffect(() => {
    const node = scroller.current
    if (!node) {
      return
    }
    const userMessageId = latestUserMessageId(conversation.timeline)
    if (userMessageId && userMessageId !== seenUserMessageId.current) {
      seenUserMessageId.current = userMessageId
      revealSentMessage.current = true
      setFollowLatest(true)
      setHasUnseen(false)
    }
    const status = conversation.decision?.status ?? null
    const previousStatus = previousDecisionStatus.current
    previousDecisionStatus.current = status
    const openedOnDecision = openedWithDecision.current
    openedWithDecision.current = false
    if (revealSentMessage.current) {
      revealSentMessage.current = false
      node.scrollTop = node.scrollHeight
      return
    }
    const shouldShowYourCall =
      status === 'open' &&
      (openedOnDecision || (previousStatus !== 'open' && followLatest))
    if (shouldShowYourCall && scrollYourCallUnderSeatRow(node)) {
      return
    }
    if (followLatest) {
      node.scrollTop = node.scrollHeight
    }
  }, [
    conversation.timeline,
    conversation.timeline.length,
    conversation.discussions,
    conversation.decision?.status,
    followLatest,
    streamTable,
  ])

  const contentKey = conversationContentKey(conversation)

  useEffect(() => {
    if (contentKey !== seenContent.current && !followLatest) {
      setHasUnseen(true)
    }
    seenContent.current = contentKey
  }, [contentKey, followLatest])

  useEffect(() => {
    const latestBot = [...conversation.timeline]
      .reverse()
      .find(
        (entry) => entry.kind === 'message' && entry.message.kind === 'bot',
      )
    if (
      latestBot?.kind === 'message' &&
      latestBot.message.kind === 'bot' &&
      !announcedIds.current.has(latestBot.message.id)
    ) {
      announcedIds.current.add(latestBot.message.id)
      const bot = botById.get(latestBot.message.botId)
      setAnnouncement(`${bot?.name ?? 'Bot'}: ${botMessageText(latestBot.message)}`)
    }
  }, [botById, conversation.timeline])

  useEffect(() => {
    const status = conversation.decision?.status
    const id = conversation.decision?.id
    const current = id && status ? `${id}-${status}` : null
    const previous = previousDecision.current
    previousDecision.current = current
    if (!id || (status !== 'pending' && status !== 'resolved')) {
      return
    }
    if (previous === current || previous === null) {
      return
    }
    const node = scroller.current?.querySelector<HTMLElement>('[data-decision-result]')
    node?.focus()
  }, [conversation.decision?.id, conversation.decision?.status])

  const decisionVisible = Boolean(conversation.decision)
  const nextTurn = conversation.pendingTurns[0]
  const liveDiscussion = Object.values(conversation.discussions).some(
    (discussion) => discussion.status === 'live',
  )
  const typingBot =
    !liveDiscussion &&
    conversation.phase !== 'stopped' &&
    conversation.phase !== 'undoWindow' &&
    conversation.phase !== 'idle' &&
    (nextTurn?.kind === 'botMessage' || nextTurn?.kind === 'reply')
      ? botById.get(nextTurn.botId)
      : undefined
  const suggestions = conversation.suggestions ?? []
  const showSuggestions =
    suggestions.length > 0 &&
    conversation.timeline.some(
      (entry) => entry.kind === 'message' && entry.message.kind === 'bot',
    )
  const timelineIds = existingBotMessageIds(conversation.timeline)
  const workingTurns =
    conversation.phase === 'stopped'
      ? []
      : Object.values(streamTable?.turns ?? {}).flatMap((turn) => {
          if (!turn.open || !turn.messageId) {
            return []
          }
          const message = streamTable?.messages[turn.messageId]
          if (!message || message.done || timelineIds.has(message.id)) {
            return []
          }
          return [message]
        })
  const concurrentBots = workingTurns.length > 1

  return (
    <div
      ref={scroller}
      className="relative mt-4 flex min-h-0 flex-1 flex-col overflow-auto pb-4"
      onScroll={(event) => {
        const node = event.currentTarget
        const distance = node.scrollHeight - node.scrollTop - node.clientHeight
        const following = distance < 48
        setFollowLatest(following)
        if (!following) {
          revealSentMessage.current = false
        }
        if (following) {
          setHasUnseen(false)
        }
      }}
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      {conversation.timeline.map((entry, index) => {
        if (entry.kind === 'message') {
          const message = entry.message
          if (message.kind === 'user') {
            return (
              <p
                key={message.id}
                className="mb-5 ml-auto w-fit max-w-[80%] self-end rounded-[18px] rounded-br-md bg-fill px-4 py-2.5 break-words whitespace-pre-wrap"
              >
                {message.text}
              </p>
            )
          }
          if (message.kind === 'system') {
            return (
              <p
                key={message.id}
                className="mb-4 text-center text-small text-muted break-words whitespace-pre-wrap"
              >
                {message.text}
              </p>
            )
          }
          const bot = botById.get(message.botId)
          return (
            <BotTurn
              key={message.id}
              bot={bot}
              message={message}
              working={false}
              concurrentBots={false}
              expanded={Boolean(openWork[message.id])}
              onToggle={() =>
                setOpenWork((current) => ({
                  ...current,
                  [message.id]: !current[message.id],
                }))
              }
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
              stopped={conversation.stoppedDiscussionId === discussion.id}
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
        const plan = decision.plan ?? conversation.plan ?? null
        return (
          <DecisionBlock
            key={`${decision.id}-${index}`}
            decision={{ ...decision, plan }}
            seatedBotIds={table.botIds}
            bots={botById}
            customOpen={customOpen}
            customText={customText}
            onCustomOpen={onCustomOpen}
            onCustomText={onCustomText}
            onChoose={onChoose}
            onCustom={onCustom}
          />
        )
      })}
      {showSuggestions ? (
        <div className="mb-4 flex flex-wrap gap-2 pl-10">
          {suggestions.map((chip) => (
            <Chip key={chip} onClick={() => onSend(chip)}>
              {chip}
            </Chip>
          ))}
        </div>
      ) : null}
      {workingTurns.map((message) => (
        <BotTurn
          key={message.id}
          bot={botById.get(message.botId)}
          message={{
            id: message.id,
            text: streamMessageText(message),
            parts: message.parts,
          }}
          working
          concurrentBots={concurrentBots}
          expanded={false}
          onToggle={() => undefined}
        />
      ))}
      {typingBot && workingTurns.length === 0 ? (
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
      {hasUnseen ? (
        <button
          type="button"
          className="sticky bottom-2 mx-auto flex min-h-tap items-center rounded-full bg-ink px-4 text-small font-medium text-on-ink"
          onClick={() => {
            setFollowLatest(true)
            setHasUnseen(false)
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
  )
}
