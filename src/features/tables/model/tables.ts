import type { Bot, Table, TableListItem } from '@/services/types'
import { tablesWhereBotSits } from '@/lib/tablesWhereBotSits'
import { TABLE_TITLE_MAX_LENGTH, TABLE_TITLE_MIN_LENGTH } from './constants'

export { tablesWhereBotSits }

export function toTableListItem(table: Table): TableListItem {
  const waitingDecisionQuestion =
    table.conversation.decision?.status === 'open'
      ? table.conversation.decision.question
      : null

  return {
    id: table.id,
    title: table.title,
    botIds: table.botIds,
    lastPreview: lastPreviewFromTable(table),
    updatedAt: table.updatedAt,
    waitingDecisionQuestion,
  }
}

export function titleFromPrompt(prompt: string): string {
  const trimmed = prompt.trim()
  if (trimmed.length <= 28) {
    return trimmed || 'New table'
  }
  return `${trimmed.slice(0, 26).trim()}…`
}

export function lastPreviewFromTable(table: Table): string {
  const conversation = table.conversation
  if (conversation.phase === 'joining' || !conversation.botsArrived) {
    return 'Bots are joining'
  }
  if (conversation.phase === 'stopped') {
    return 'Discussion stopped'
  }
  const live = Object.values(conversation.discussions).find(
    (discussion) => discussion.status === 'live',
  )
  if (live) {
    const count = live.participantBotIds.length || conversation.seatedBotIds.length
    return `${count} bots discussing`
  }

  const decision = conversation.decision
  if (
    (decision?.status === 'pending' || decision?.status === 'resolved') &&
    decision.choice
  ) {
    if (decision.choice.kind === 'custom') {
      return `You chose ${decision.choice.text}`
    }
    const optionId = decision.choice.kind === 'option' ? decision.choice.optionId : null
    const option = optionId
      ? decision.options.find((item) => item.id === optionId)
      : undefined
    return option ? `You chose ${option.title}` : table.lastPreview
  }

  const concluded = Object.values(conversation.discussions).find(
    (discussion) => discussion.status === 'complete' && discussion.conclusion,
  )
  if (concluded?.conclusion && decision?.status !== 'open') {
    return concluded.conclusion
  }

  for (let index = table.conversation.timeline.length - 1; index >= 0; index -= 1) {
    const entry = table.conversation.timeline[index]
    if (entry?.kind !== 'message') {
      continue
    }
    if (entry.message.kind === 'bot') {
      return (
        entry.message.parts
          ?.filter((part) => part.type === 'text')
          .map((part) => part.text)
          .join('') || entry.message.text
      )
    }
    if (entry.message.kind === 'user') {
      return `You: ${entry.message.text}`
    }
  }

  return table.prompt
}

export function botsForIds(botIds: string[], bots: Bot[]): Bot[] {
  return botIds
    .map((botId) => bots.find((bot) => bot.id === botId))
    .filter((bot): bot is Bot => Boolean(bot))
}

export function botsForTable(table: Table, bots: Bot[]): Bot[] {
  return botsForIds(table.botIds, bots)
}

export function matchesSearch(value: string, query: string): boolean {
  return value.toLowerCase().includes(query.trim().toLowerCase())
}

export function filterTables(tables: TableListItem[], query: string): TableListItem[] {
  const trimmed = query.trim()
  if (!trimmed) {
    return tables
  }

  return tables.filter((table) =>
    matchesSearch(
      `${table.title} ${table.lastPreview} ${table.waitingDecisionQuestion ?? ''}`,
      trimmed,
    ),
  )
}

export function filterBots(bots: Bot[], query: string): Bot[] {
  const trimmed = query.trim()
  if (!trimmed) {
    return bots
  }

  return bots.filter((bot) =>
    matchesSearch(`${bot.name} ${bot.role} ${bot.job}`, trimmed),
  )
}

export function firstTableForList(tables: TableListItem[]): TableListItem | undefined {
  const { waiting, rest } = sortTablesForList(tables)
  return waiting[0] ?? rest[0]
}

export function sortTablesForList(tables: TableListItem[]): {
  waiting: TableListItem[]
  rest: TableListItem[]
} {
  const waiting = tables.filter((table) => table.waitingDecisionQuestion)
  const rest = tables
    .filter((table) => !table.waitingDecisionQuestion)
    .slice()
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  return { waiting, rest }
}

export function normalizeTableTitle(title: string): string | null {
  const trimmed = title.trim()
  if (
    trimmed.length < TABLE_TITLE_MIN_LENGTH ||
    trimmed.length > TABLE_TITLE_MAX_LENGTH
  ) {
    return null
  }
  return trimmed
}

export function formatTableTime(iso: string, now = Date.now()): string {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) {
    return ''
  }
  const deltaMs = Math.max(0, now - then)
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (deltaMs < minute) {
    return 'Now'
  }
  if (deltaMs < hour) {
    return `${Math.floor(deltaMs / minute)}m`
  }
  if (deltaMs < day) {
    return `${Math.floor(deltaMs / hour)}h`
  }
  if (deltaMs < 7 * day) {
    return new Date(then).toLocaleDateString('en-US', { weekday: 'short' })
  }
  return new Date(then).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}
