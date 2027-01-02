import {
  chooseOpenDecision,
  createEmptyConversation,
  interject,
  removeBotFromConversation,
  resumeConversation,
  runPendingTurns,
  setAskOnlyBot,
  stopConversation,
  tickUndoWindow,
  undoOpenDecision,
} from '@/features/conversation/model/conversation'
import {
  filterBots,
  filterTables,
  lastPreviewFromTable,
  titleFromPrompt,
  toTableListItem,
} from '@/features/tables/model/tables'
import { UNDO_WINDOW_MS } from '@/lib/constants'
import { createId } from '@/lib/ids'
import type { RoundtableService } from '@/services/roundtableService'
import type {
  Bot,
  BotDraft,
  BotId,
  ConversationState,
  Decision,
  Discussion,
  RoundtableSnapshot,
  Table,
  TableId,
} from '@/services/types'
import { MAX_BOTS_PER_TABLE } from '@/features/bots/model/constants'
import { createFreshSnapshot, DEFAULT_NEW_TABLE_BOT_IDS } from './seed'
import type { SnapshotStorage } from './storage'

export type MockServiceOptions = {
  storage?: SnapshotStorage
  now?: () => number
  autoAdvance?: boolean
}

function cloneSnapshot(snapshot: RoundtableSnapshot): RoundtableSnapshot {
  return structuredClone(snapshot)
}

export function createMockRoundtableService(
  options: MockServiceOptions = {},
): RoundtableService {
  const now = options.now ?? (() => Date.now())
  const autoAdvance = options.autoAdvance ?? true
  const storage = options.storage
  let snapshot = cloneSnapshot(storage?.read() ?? createFreshSnapshot())
  const undoTimers = new Map<TableId, ReturnType<typeof setTimeout>>()

  const persist = () => {
    storage?.write(cloneSnapshot(snapshot))
  }

  const isoNow = () => new Date(now()).toISOString()

  const getTableOrThrow = (tableId: TableId): Table => {
    const table = snapshot.tables.find((item) => item.id === tableId)
    if (!table) {
      throw new Error(`Table ${tableId} was not found`)
    }
    return table
  }

  const replaceTable = (table: Table) => {
    snapshot = {
      ...snapshot,
      tables: snapshot.tables.map((item) => (item.id === table.id ? table : item)),
    }
    persist()
  }

  const withConversation = (table: Table, conversation: ConversationState): Table => {
    const next: Table = {
      ...table,
      botIds: conversation.seatedBotIds,
      conversation,
      updatedAt: isoNow(),
      lastPreview: '',
    }
    next.lastPreview = lastPreviewFromTable(next)
    return next
  }

  const settleDecision = (tableId: TableId) => {
    const table = snapshot.tables.find((item) => item.id === tableId)
    if (!table) {
      return
    }
    const conversation = tickUndoWindow(table.conversation, now())
    if (conversation !== table.conversation) {
      replaceTable(withConversation(table, conversation))
    }
  }

  const scheduleUndo = (tableId: TableId) => {
    const existing = undoTimers.get(tableId)
    if (existing) {
      clearTimeout(existing)
    }
    const timer = setTimeout(() => {
      undoTimers.delete(tableId)
      settleDecision(tableId)
    }, UNDO_WINDOW_MS)
    undoTimers.set(tableId, timer)
  }

  const openingTurns = (prompt: string, botIds: BotId[]) => {
    const discussionId = createId('disc')
    const decision: Decision = {
      id: createId('dec'),
      question: 'How should we start?',
      status: 'open',
      options: [
        {
          id: createId('opt'),
          title: 'A quick first draft',
          detail: 'Today',
          reason: 'A small start is cheaper to change.',
          backerBotIds: botIds.slice(0, 2),
        },
        {
          id: createId('opt'),
          title: 'A detailed plan',
          detail: 'This week',
          reason: 'A quick draft might miss the bigger picture.',
          backerBotIds: botIds.slice(2, 3),
        },
      ],
    }
    const discussion: Discussion = {
      id: discussionId,
      status: 'live',
      participantBotIds: botIds,
      lines: [],
    }
    const speaker = botIds[0]
    return [
      ...botIds.map((botId) => ({ kind: 'join' as const, botId })),
      ...(speaker
        ? [
            {
              kind: 'botMessage' as const,
              botId: speaker,
              text: `Happy to help with this. Let’s settle the first step together.`,
            },
          ]
        : []),
      { kind: 'startDiscussion' as const, discussion },
      ...botIds.flatMap((botId, index) => [
        {
          kind: 'discussionLine' as const,
          discussionId,
          line: {
            botId,
            text:
              index === 0
                ? `I’d start small on “${prompt}”.`
                : 'Agreed. Let’s keep the first step cheap to change.',
          },
        },
      ]),
      {
        kind: 'endDiscussion' as const,
        discussionId,
        conclusion: 'Most favor starting with a quick first draft.',
        dissent: botIds[2]
          ? { botId: botIds[2], reason: 'A quick draft might miss the bigger picture.' }
          : undefined,
      },
      { kind: 'openDecision' as const, decision },
    ]
  }

  const restoreUndoWindows = () => {
    for (const table of snapshot.tables) {
      const decision = table.conversation.decision
      if (decision?.status !== 'pending' || decision.undoExpiresAt === undefined) {
        continue
      }
      const remainingMs = decision.undoExpiresAt - now()
      if (remainingMs <= 0) {
        settleDecision(table.id)
        continue
      }
      const timer = setTimeout(() => {
        undoTimers.delete(table.id)
        settleDecision(table.id)
      }, remainingMs)
      undoTimers.set(table.id, timer)
    }
  }

  persist()
  restoreUndoWindows()

  return {
    async listTables(query) {
      return filterTables(snapshot.tables.map(toTableListItem), query ?? '')
    },

    async getTable(tableId) {
      settleDecision(tableId)
      return snapshot.tables.find((table) => table.id === tableId) ?? null
    },

    async listBots(query) {
      return filterBots(snapshot.bots, query ?? '')
    },

    async getBot(botId) {
      return snapshot.bots.find((bot) => bot.id === botId) ?? null
    },

    async createTable({ prompt }) {
      const trimmed = prompt.trim()
      const botIds = DEFAULT_NEW_TABLE_BOT_IDS.filter((botId) =>
        snapshot.bots.some((bot) => bot.id === botId),
      )
      let conversation = createEmptyConversation([])
      conversation = {
        ...conversation,
        pendingTurns: openingTurns(trimmed, botIds),
        timeline: [
          {
            kind: 'message',
            message: {
              id: createId('msg'),
              kind: 'user',
              text: trimmed,
              createdAt: isoNow(),
            },
          },
        ],
      }
      if (autoAdvance) {
        conversation = runPendingTurns(conversation, isoNow())
      }

      const table: Table = {
        id: createId('table'),
        title: titleFromPrompt(trimmed),
        prompt: trimmed,
        botIds: conversation.seatedBotIds,
        summary: {
          shortLine: 'Next step open',
          facts: [{ label: 'Next step', value: 'Open' }],
        },
        conversation,
        updatedAt: isoNow(),
        lastPreview: trimmed,
      }
      snapshot = { ...snapshot, tables: [table, ...snapshot.tables] }
      persist()
      return table
    },

    async renameTable(tableId, title) {
      const table = getTableOrThrow(tableId)
      const trimmed = title.trim()
      if (trimmed.length < 1 || trimmed.length > 40) {
        throw new Error('Use 1 to 40 characters.')
      }
      const next = { ...table, title: trimmed, updatedAt: isoNow() }
      replaceTable(next)
      return next
    },

    async deleteTable(tableId) {
      snapshot = {
        ...snapshot,
        tables: snapshot.tables.filter((table) => table.id !== tableId),
      }
      persist()
    },

    async addBot(tableId, botId) {
      const table = getTableOrThrow(tableId)
      if (!snapshot.bots.some((bot) => bot.id === botId)) {
        throw new Error(`Bot ${botId} was not found`)
      }
      if (table.botIds.includes(botId)) {
        return table
      }
      if (table.botIds.length >= MAX_BOTS_PER_TABLE) {
        throw new Error(`This table already has ${MAX_BOTS_PER_TABLE} bots.`)
      }
      const conversation = {
        ...table.conversation,
        seatedBotIds: [...table.conversation.seatedBotIds, botId],
      }
      const next = withConversation(table, conversation)
      replaceTable(next)
      return next
    },

    async replaceBot(tableId, fromBotId, toBotId) {
      const table = getTableOrThrow(tableId)
      if (!snapshot.bots.some((bot) => bot.id === toBotId)) {
        throw new Error(`Bot ${toBotId} was not found`)
      }
      const conversation = {
        ...removeBotFromConversation(table.conversation, fromBotId),
        seatedBotIds: table.conversation.seatedBotIds.map((botId) =>
          botId === fromBotId ? toBotId : botId,
        ),
      }
      const next = withConversation(table, conversation)
      replaceTable(next)
      return next
    },

    async removeBot(tableId, botId) {
      const table = getTableOrThrow(tableId)
      const conversation = removeBotFromConversation(table.conversation, botId)
      const next = withConversation(table, conversation)
      replaceTable(next)
      return next
    },

    async createBot(draft, tableId) {
      const bot: Bot = { id: createId('bot'), ...draft }
      snapshot = { ...snapshot, bots: [...snapshot.bots, bot] }
      persist()
      if (tableId) {
        await this.addBot(tableId, bot.id)
      }
      return bot
    },

    async editBot(botId, draft: BotDraft) {
      const existing = snapshot.bots.find((bot) => bot.id === botId)
      if (!existing) {
        throw new Error(`Bot ${botId} was not found`)
      }
      const bot = { ...existing, ...draft }
      snapshot = {
        ...snapshot,
        bots: snapshot.bots.map((item) => (item.id === botId ? bot : item)),
      }
      persist()
      return bot
    },

    async askOnlyBot({ tableId, botId }) {
      const table = getTableOrThrow(tableId)
      const next = withConversation(table, setAskOnlyBot(table.conversation, botId))
      replaceTable(next)
      return next
    },

    async sendMessage({ tableId, text }) {
      const table = getTableOrThrow(tableId)
      const next = withConversation(
        table,
        interject(table.conversation, text, isoNow()),
      )
      replaceTable(next)
      return next
    },

    async stopConversation(tableId) {
      const table = getTableOrThrow(tableId)
      const next = withConversation(table, stopConversation(table.conversation))
      replaceTable(next)
      return next
    },

    async resumeConversation(tableId) {
      const table = getTableOrThrow(tableId)
      let conversation = resumeConversation(table.conversation)
      if (autoAdvance) {
        conversation = runPendingTurns(conversation, isoNow())
      }
      const next = withConversation(table, conversation)
      replaceTable(next)
      return next
    },

    async chooseDecision(tableId, optionId) {
      const table = getTableOrThrow(tableId)
      const conversation = chooseOpenDecision(
        table.conversation,
        { kind: 'option', optionId },
        now(),
      )
      const next = withConversation(table, conversation)
      replaceTable(next)
      scheduleUndo(tableId)
      return next
    },

    async customAnswerDecision(tableId, text) {
      const table = getTableOrThrow(tableId)
      const conversation = chooseOpenDecision(
        table.conversation,
        { kind: 'custom', text: text.trim() },
        now(),
      )
      const next = withConversation(table, conversation)
      replaceTable(next)
      scheduleUndo(tableId)
      return next
    },

    async undoDecision(tableId) {
      const timer = undoTimers.get(tableId)
      if (timer) {
        clearTimeout(timer)
        undoTimers.delete(tableId)
      }
      settleDecision(tableId)
      const table = getTableOrThrow(tableId)
      const next = withConversation(table, undoOpenDecision(table.conversation, now()))
      replaceTable(next)
      return next
    },
  }
}
