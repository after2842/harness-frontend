import type { MessagePart, TextPart } from '@/services/types'
import type { StreamEvent } from '@/services/contracts/streamEvents'
import { textPartFor } from './messageParts'

export type StreamBotMessage = {
  id: string
  botId: string
  turnId: string
  parts: MessagePart[]
  done: boolean
}

export type StreamTableState = {
  tableId: string
  lastSeq: number
  needsResync: boolean
  messages: Record<string, StreamBotMessage>
  turns: Record<string, { botId: string; messageId: string | null; open: boolean }>
  lastError: { code: string; retryable: boolean } | null
}

export function createStreamTableState(tableId: string): StreamTableState {
  return {
    tableId,
    lastSeq: 0,
    needsResync: false,
    messages: {},
    turns: {},
    lastError: null,
  }
}

function textOf(parts: MessagePart[]): string {
  return parts
    .filter((part): part is TextPart => part.type === 'text')
    .map((part) => part.text)
    .join('')
}

function ensureMessage(
  state: StreamTableState,
  turnId: string,
  messageId: string,
): StreamBotMessage {
  const existing = state.messages[messageId]
  if (existing) {
    return existing
  }
  const turn = state.turns[turnId]
  return {
    id: messageId,
    botId: turn?.botId ?? '',
    turnId,
    parts: [textPartFor(messageId, '')],
    done: false,
  }
}

function replacePart(parts: MessagePart[], next: MessagePart): MessagePart[] {
  const index = parts.findIndex((part) => part.id === next.id)
  if (index === -1) {
    return [...parts, next]
  }
  return parts.map((part, partIndex) => (partIndex === index ? next : part))
}

function renamePartId(part: MessagePart, fromId: string, toId: string): MessagePart {
  if (part.type === 'text' && part.id === `${fromId}-text`) {
    return { ...part, id: `${toId}-text` }
  }
  if (part.type === 'reasoning' && part.id === `${fromId}-reasoning`) {
    return { ...part, id: `${toId}-reasoning` }
  }
  return part
}

function renameMessage(
  state: StreamTableState,
  turnId: string,
  fromId: string,
  toId: string,
): void {
  if (fromId === toId) {
    return
  }
  const message = state.messages[fromId]
  if (!message) {
    return
  }
  delete state.messages[fromId]
  state.messages[toId] = {
    ...message,
    id: toId,
    parts: message.parts.map((part) => renamePartId(part, fromId, toId)),
  }
  const turn = state.turns[turnId]
  if (turn) {
    state.turns[turnId] = { ...turn, messageId: toId }
  }
}

export function applyStreamEvent(
  state: StreamTableState,
  event: StreamEvent,
): StreamTableState {
  if (event.tableId !== state.tableId) {
    return state
  }
  if (event.seq <= state.lastSeq) {
    return state
  }
  const needsResync = state.needsResync || event.seq > state.lastSeq + 1
  const next: StreamTableState = {
    ...state,
    lastSeq: event.seq,
    needsResync,
    messages: { ...state.messages },
    turns: { ...state.turns },
  }

  if (event.type === 'turn.start') {
    const messageId = `msg_${event.turnId}`
    next.turns[event.turnId] = { botId: event.botId, messageId, open: true }
    next.messages[messageId] = {
      id: messageId,
      botId: event.botId,
      turnId: event.turnId,
      parts: [textPartFor(messageId, '')],
      done: false,
    }
    return next
  }

  if (event.type === 'reasoning.delta' || event.type === 'reasoning.done') {
    const turn = next.turns[event.turnId]
    const messageId = turn?.messageId
    if (!messageId) {
      return next
    }
    const message = ensureMessage(next, event.turnId, messageId)
    const current = message.parts.find((part) => part.type === 'reasoning')
    const reasoning =
      current?.type === 'reasoning'
        ? current
        : { type: 'reasoning' as const, id: `${messageId}-reasoning`, text: '', done: false }
    const updated =
      event.type === 'reasoning.delta'
        ? { ...reasoning, text: reasoning.text + event.text }
        : { ...reasoning, durationMs: event.durationMs, done: true }
    next.messages[messageId] = { ...message, parts: replacePart(message.parts, updated) }
    return next
  }

  if (event.type === 'tool.start') {
    const turn = next.turns[event.turnId]
    const messageId = turn?.messageId
    if (!messageId) {
      return next
    }
    const message = ensureMessage(next, event.turnId, messageId)
    next.messages[messageId] = {
      ...message,
      parts: [
        ...message.parts,
        {
          type: 'tool',
          id: event.callId,
          callId: event.callId,
          name: event.name,
          label: event.label,
          args: '',
        },
      ],
    }
    return next
  }

  if (
    event.type === 'tool.args.delta' ||
    event.type === 'tool.result' ||
    event.type === 'tool.error'
  ) {
    const message = Object.values(next.messages).find((item) =>
      item.parts.some((part) => part.type === 'tool' && part.callId === event.callId),
    )
    if (!message) {
      return next
    }
    const tool = message.parts.find(
      (part) => part.type === 'tool' && part.callId === event.callId,
    )
    if (!tool || tool.type !== 'tool') {
      return next
    }
    const updated =
      event.type === 'tool.args.delta'
        ? { ...tool, args: tool.args + event.text }
        : event.type === 'tool.result'
          ? { ...tool, summary: event.summary, ok: event.ok }
          : { ...tool, errorMessage: event.userMessage, ok: false }
    next.messages[message.id] = { ...message, parts: replacePart(message.parts, updated) }
    return next
  }

  if (event.type === 'message.delta' || event.type === 'message.done') {
    const turn = next.turns[event.turnId]
    const boundId = turn?.messageId ?? `msg_${event.turnId}`
    if (!turn) {
      next.turns[event.turnId] = {
        botId: '',
        messageId: boundId,
        open: true,
      }
    }
    const message = ensureMessage(next, event.turnId, boundId)
    const text = message.parts.find((part): part is TextPart => part.type === 'text')
    const currentText = text?.text ?? ''
    const updatedText = textPartFor(
      boundId,
      event.type === 'message.delta' ? currentText + event.text : currentText,
    )
    next.messages[boundId] = {
      ...message,
      id: boundId,
      parts: replacePart(message.parts, updatedText),
      done: event.type === 'message.done' ? true : message.done,
    }
    if (event.type === 'message.done') {
      renameMessage(next, event.turnId, boundId, event.messageId)
    }
    return next
  }

  if (event.type === 'turn.end') {
    const turn = next.turns[event.turnId]
    if (turn) {
      next.turns[event.turnId] = { ...turn, open: false }
    }
    return next
  }

  if (event.type === 'error') {
    next.lastError = { code: event.code, retryable: event.retryable }
    return next
  }

  return next
}

export function streamMessageText(message: StreamBotMessage): string {
  return textOf(message.parts)
}
