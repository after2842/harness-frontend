import { createId } from '@/lib/ids'
import {
  isUndoWindowOpen,
  openDecision,
  resolveDecision,
  startUndoWindow,
  undoDecisionChoice,
} from '@/features/decisions/model/decision'
import { withBotMessageParts } from './messageParts'
import type {
  BotId,
  ConversationState,
  DecisionChoice,
  Discussion,
  Message,
  MessagePart,
  PendingTurn,
  TimelineEntry,
} from '@/services/types'

export type BotTurnCommit = {
  id: string
  parts: MessagePart[]
  text: string
  stopped?: boolean
  workDurationMs?: number
}

export function createEmptyConversation(seatedBotIds: BotId[]): ConversationState {
  return {
    phase: 'joining',
    botsArrived: false,
    seatedBotIds: [...seatedBotIds],
    askOnlyBotId: null,
    timeline: [],
    discussions: {},
    decision: null,
    pendingTurns: [],
    pausedTurns: [],
    stoppedDiscussionId: null,
  }
}

export function canStopConversation(state: ConversationState): boolean {
  return (
    state.botsArrived &&
    state.phase !== 'joining' &&
    state.phase !== 'stopped' &&
    state.pendingTurns.some((turn) => turn.kind !== 'openDecision')
  )
}

export function seatedReplyBot(
  state: ConversationState,
  preferredBotId?: BotId,
): BotId | null {
  if (state.askOnlyBotId && state.seatedBotIds.includes(state.askOnlyBotId)) {
    return state.askOnlyBotId
  }

  if (preferredBotId && state.seatedBotIds.includes(preferredBotId)) {
    return preferredBotId
  }

  return state.seatedBotIds[0] ?? null
}

function appendMessage(state: ConversationState, message: Message): ConversationState {
  return {
    ...state,
    timeline: [...state.timeline, { kind: 'message', message }],
  }
}

function freezeLiveDiscussion(state: ConversationState): ConversationState {
  const live = Object.values(state.discussions).find(
    (discussion) => discussion.status === 'live',
  )
  if (!live) {
    return state
  }

  return {
    ...state,
    stoppedDiscussionId: live.id,
    discussions: {
      ...state.discussions,
      [live.id]: { ...live, status: 'complete' },
    },
  }
}

function remainingDiscussionTurns(turns: PendingTurn[]): PendingTurn[] {
  return turns.filter(
    (turn) =>
      turn.kind === 'discussionLine' ||
      turn.kind === 'endDiscussion' ||
      turn.kind === 'openDecision' ||
      turn.kind === 'startDiscussion',
  )
}

export function markBotsArrived(state: ConversationState): ConversationState {
  return {
    ...state,
    botsArrived: true,
    phase: state.pendingTurns.length > 0 ? 'discussing' : 'idle',
  }
}

export function applyTurn(
  state: ConversationState,
  turn: PendingTurn,
  nowIso: string,
  commit?: BotTurnCommit,
): ConversationState {
  if (turn.kind === 'join') {
    if (state.seatedBotIds.includes(turn.botId)) {
      return state
    }
    return { ...state, seatedBotIds: [...state.seatedBotIds, turn.botId] }
  }

  if (turn.kind === 'botMessage' || turn.kind === 'reply') {
    if (!state.seatedBotIds.includes(turn.botId)) {
      return state
    }
    return appendMessage(
      state,
      withBotMessageParts({
        id: commit?.id ?? createId('msg'),
        kind: 'bot',
        botId: turn.botId,
        text: commit?.text ?? turn.text,
        createdAt: nowIso,
        parts: commit?.parts,
        stopped: commit?.stopped,
        workDurationMs: commit?.workDurationMs,
      }),
    )
  }

  if (turn.kind === 'startDiscussion') {
    const discussion: Discussion = { ...turn.discussion, status: 'live', lines: [] }
    return {
      ...state,
      phase: 'discussing',
      stoppedDiscussionId: null,
      discussions: { ...state.discussions, [discussion.id]: discussion },
      timeline: [
        ...state.timeline,
        { kind: 'discussion', discussionId: discussion.id },
      ],
    }
  }

  if (turn.kind === 'discussionLine') {
    const discussion = state.discussions[turn.discussionId]
    if (!discussion || !state.seatedBotIds.includes(turn.line.botId)) {
      return state
    }
    return {
      ...state,
      discussions: {
        ...state.discussions,
        [discussion.id]: {
          ...discussion,
          lines: [...discussion.lines, turn.line],
          participantBotIds: discussion.participantBotIds.includes(turn.line.botId)
            ? discussion.participantBotIds
            : [...discussion.participantBotIds, turn.line.botId],
        },
      },
    }
  }

  if (turn.kind === 'endDiscussion') {
    const discussion = state.discussions[turn.discussionId]
    if (!discussion) {
      return state
    }
    return {
      ...state,
      discussions: {
        ...state.discussions,
        [discussion.id]: {
          ...discussion,
          status: 'complete',
          conclusion: turn.conclusion,
          dissent: turn.dissent,
        },
      },
    }
  }

  return {
    ...state,
    phase: 'awaitingDecision',
    decision: openDecision(turn.decision),
    timeline: [...state.timeline, { kind: 'decision', decisionId: turn.decision.id }],
  }
}

export function advanceConversation(
  state: ConversationState,
  nowIso: string,
  commit?: BotTurnCommit,
): ConversationState {
  if (state.phase === 'stopped' || state.pendingTurns.length === 0) {
    return state
  }

  const [nextTurn, ...rest] = state.pendingTurns
  if (!nextTurn) {
    return state
  }

  let next = applyTurn({ ...state, pendingTurns: rest }, nextTurn, nowIso, commit)

  if (nextTurn.kind === 'join' && rest.every((turn) => turn.kind !== 'join')) {
    next = markBotsArrived(next)
  }

  if (next.pendingTurns.length === 0 && next.phase === 'discussing') {
    next = {
      ...next,
      phase: next.decision?.status === 'open' ? 'awaitingDecision' : 'idle',
    }
  }

  return next
}

export function runPendingTurns(
  state: ConversationState,
  nowIso: string,
): ConversationState {
  let next = state
  while (next.pendingTurns.length > 0 && next.phase !== 'stopped') {
    next = advanceConversation(next, nowIso)
  }
  return next
}

export function interject(
  state: ConversationState,
  text: string,
  nowIso: string,
  replyText = 'Noted. I’ll keep that in mind as we go.',
): ConversationState {
  const trimmed = text.trim()
  if (!trimmed) {
    return state
  }

  const frozen = freezeLiveDiscussion(state)
  const queuedTurns =
    frozen.pendingTurns.length > 0 ? frozen.pendingTurns : frozen.pausedTurns
  const continuedTurns = remainingDiscussionTurns(queuedTurns)
  const withUser = appendMessage(
    {
      ...frozen,
      pendingTurns: [],
      pausedTurns: [],
    },
    {
      id: createId('msg'),
      kind: 'user',
      text: trimmed,
      addressedBotId: frozen.askOnlyBotId ?? undefined,
      createdAt: nowIso,
    },
  )

  const replyBotId = seatedReplyBot(withUser)
  const withReply = replyBotId
    ? applyTurn(
        withUser,
        { kind: 'reply', botId: replyBotId, text: replyText },
        nowIso,
      )
    : appendMessage(withUser, {
        id: createId('msg'),
        kind: 'system',
        text: 'Add a bot to get a reply',
        createdAt: nowIso,
      })

  if (continuedTurns.length === 0) {
    return {
      ...withReply,
      phase: withReply.decision?.status === 'open' ? 'awaitingDecision' : 'idle',
    }
  }

  const continuedDiscussionId = createId('disc')
  const continued: PendingTurn[] = [
    {
      kind: 'startDiscussion',
      discussion: {
        id: continuedDiscussionId,
        status: 'live',
        participantBotIds: [],
        lines: [],
      },
    },
    ...continuedTurns.map((turn) =>
      turn.kind === 'discussionLine'
        ? { ...turn, discussionId: continuedDiscussionId }
        : turn.kind === 'endDiscussion'
          ? { ...turn, discussionId: continuedDiscussionId }
          : turn,
    ),
  ]

  return {
    ...withReply,
    phase: 'discussing',
    pendingTurns: continued,
  }
}

export function stopConversation(state: ConversationState): ConversationState {
  if (!canStopConversation(state)) {
    return state
  }

  const frozen = freezeLiveDiscussion(state)
  return {
    ...frozen,
    phase: 'stopped',
    pausedTurns: frozen.pendingTurns,
    pendingTurns: [],
  }
}

export function appendStoppedBotTurn(
  state: ConversationState,
  botId: BotId,
  commit: BotTurnCommit,
  nowIso: string,
): ConversationState {
  const withMessage = appendMessage(
    state,
    withBotMessageParts({
      id: commit.id,
      kind: 'bot',
      botId,
      text: commit.text,
      createdAt: nowIso,
      parts: commit.parts,
      stopped: true,
      workDurationMs: commit.workDurationMs,
    }),
  )
  const [firstPaused, ...restPaused] = withMessage.pausedTurns
  const dropPaused =
    firstPaused &&
    (firstPaused.kind === 'botMessage' || firstPaused.kind === 'reply') &&
    firstPaused.botId === botId
  return {
    ...withMessage,
    pausedTurns: dropPaused ? restPaused : withMessage.pausedTurns,
  }
}

export function resumeConversation(state: ConversationState): ConversationState {
  if (state.phase !== 'stopped') {
    return state
  }

  const stoppedId = state.stoppedDiscussionId
  const moreLines =
    Boolean(stoppedId) &&
    state.pausedTurns.some(
      (turn) =>
        (turn.kind === 'discussionLine' || turn.kind === 'endDiscussion') &&
        turn.discussionId === stoppedId,
    )
  const discussions =
    stoppedId && moreLines && state.discussions[stoppedId]
      ? {
          ...state.discussions,
          [stoppedId]: { ...state.discussions[stoppedId], status: 'live' as const },
        }
      : state.discussions

  return {
    ...state,
    phase: state.pausedTurns.length > 0 ? 'discussing' : 'idle',
    pendingTurns: state.pausedTurns,
    pausedTurns: [],
    stoppedDiscussionId: null,
    discussions,
  }
}

export function setAskOnlyBot(
  state: ConversationState,
  botId: BotId | null,
): ConversationState {
  if (botId && !state.seatedBotIds.includes(botId)) {
    return state
  }
  return { ...state, askOnlyBotId: botId }
}

export function removeBotFromConversation(
  state: ConversationState,
  botId: BotId,
): ConversationState {
  return {
    ...state,
    seatedBotIds: state.seatedBotIds.filter((id) => id !== botId),
    askOnlyBotId: state.askOnlyBotId === botId ? null : state.askOnlyBotId,
    pendingTurns: state.pendingTurns.filter((turn) => turnBotId(turn) !== botId),
    pausedTurns: state.pausedTurns.filter((turn) => turnBotId(turn) !== botId),
  }
}

function turnBotId(turn: PendingTurn): BotId | null {
  if (turn.kind === 'join' || turn.kind === 'botMessage' || turn.kind === 'reply') {
    return turn.botId
  }
  if (turn.kind === 'discussionLine') {
    return turn.line.botId
  }
  return null
}

export function chooseOpenDecision(
  state: ConversationState,
  choice: DecisionChoice,
  now: number,
): ConversationState {
  if (!state.decision || state.decision.status !== 'open') {
    return state
  }

  return {
    ...state,
    phase: 'undoWindow',
    decision: startUndoWindow(state.decision, choice, now),
  }
}

export function undoOpenDecision(
  state: ConversationState,
  now: number,
): ConversationState {
  if (!state.decision) {
    return state
  }

  const decision = undoDecisionChoice(state.decision, now)
  return {
    ...state,
    phase: decision.status === 'open' ? 'awaitingDecision' : 'idle',
    decision,
  }
}

export function confirmPendingDecision(
  state: ConversationState,
  now: number,
): ConversationState {
  if (!state.decision) {
    return state
  }

  const resolved = resolveDecision(state.decision, now)
  if (resolved.status !== 'resolved') {
    return state
  }

  return {
    ...state,
    phase: 'idle',
    decision: resolved,
  }
}

export function tickUndoWindow(
  state: ConversationState,
  now: number,
): ConversationState {
  if (!state.decision || !isUndoWindowOpen(state.decision, now)) {
    if (state.decision?.status === 'pending') {
      return confirmPendingDecision(state, now)
    }
    return state
  }
  return state
}

export function visibleReplyAfterInterjection(
  timeline: TimelineEntry[],
  userText: string,
): boolean {
  const userIndex = timeline.findIndex(
    (entry) =>
      entry.kind === 'message' &&
      entry.message.kind === 'user' &&
      entry.message.text === userText,
  )
  if (userIndex < 0) {
    return false
  }
  const next = timeline[userIndex + 1]
  return next?.kind === 'message' && next.message.kind === 'bot'
}

export function isAwaitingScenario(state: ConversationState): boolean {
  return state.suggestions !== undefined
}
