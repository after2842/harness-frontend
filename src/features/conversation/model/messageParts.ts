import type { BotMessage, MessagePart, TextPart } from '@/services/types'

export function textPartFor(messageId: string, text: string): TextPart {
  return { type: 'text', id: `${messageId}-text`, text }
}

export function botMessageText(message: BotMessage): string {
  const text = message.parts
    .filter((part): part is TextPart => part.type === 'text')
    .map((part) => part.text)
    .join('')
  return text || message.text
}

export function withBotMessageParts(message: {
  id: string
  kind: 'bot'
  botId: string
  text: string
  createdAt: string
  parts?: MessagePart[]
}): BotMessage {
  const parts =
    message.parts && message.parts.length > 0
      ? message.parts
      : [textPartFor(message.id, message.text)]
  return {
    ...message,
    parts,
    text: parts
      .filter((part): part is TextPart => part.type === 'text')
      .map((part) => part.text)
      .join(''),
  }
}
