import {
  advanceConversation,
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
  normalizeTableTitle,
  toTableListItem,
} from '@/features/tables/model/tables'
import { UNDO_WINDOW_MS } from '@/lib/constants'
import { createId } from '@/lib/ids'
import type { RoundtableService } from '@/services/roundtableService'
import type {
  Bot,
  BotDraft,
  ConversationState,
  PendingTurn,
  RoundtableSnapshot,
  Table,
  TableId,
} from '@/services/types'
import { MAX_BOTS_PER_TABLE } from '@/features/bots/model/constants'
import { createFreshSnapshot } from './seed'
import {
  CUSTOM_FOLLOW_UP,
  FACT_REPLY,
  isFactQuestion,
  openingTurnsForScenario,
  planForChoice,
  scenarioForPrompt,
  titleFromGeneralPrompt,
} from './scenarios'
import type { SnapshotStorage } from './storage'

const JOIN_DELAY_MS = 320
const LINE_DELAY_MS = 3_000
const TURN_DELAY_MS = 700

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
  const pausedUndoMs = new Map<TableId, number>()
  const turnTimers = new Map<TableId, ReturnType<typeof setTimeout>>()
  const listeners = new Map<TableId, Set<(table: Table) => void>>()
  let replyIndex = 0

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

  const notify = (table: Table) => {
    for (const listener of listeners.get(table.id) ?? []) {
      listener(table)
    }
  }

  const replaceTable = (table: Table) => {
    snapshot = {
      ...snapshot,
      tables: snapshot.tables.map((item) => (item.id === table.id ? table : item)),
    }
    persist()
    notify(table)
  }

  const delayForTurn = (turn: PendingTurn | undefined) => {
    if (!turn) {
      return TURN_DELAY_MS
    }
    if (turn.kind === 'join') {
      return JOIN_DELAY_MS
    }
    if (turn.kind === 'discussionLine' || turn.kind === 'openDecision') {
      return LINE_DELAY_MS
    }
    return TURN_DELAY_MS
  }

  const scheduleTurns = (tableId: TableId) => {
    if (autoAdvance) {
      return
    }
    const existing = turnTimers.get(tableId)
    if (existing) {
      clearTimeout(existing)
    }
    const table = snapshot.tables.find((item) => item.id === tableId)
    if (
      !table ||
      table.conversation.phase === 'stopped' ||
      table.conversation.pendingTurns.length === 0
    ) {
      turnTimers.delete(tableId)
      return
    }
    const timer = setTimeout(() => {
      turnTimers.delete(tableId)
      const current = snapshot.tables.find((item) => item.id === tableId)
      if (!current || current.conversation.phase === 'stopped') {
        return
      }
      const conversation = advanceConversation(current.conversation, isoNow())
      replaceTable(withConversation(current, conversation))
      scheduleTurns(tableId)
    }, delayForTurn(table.conversation.pendingTurns[0]))
    turnTimers.set(tableId, timer)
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

  const FOLLOW_UPS: Record<string, string> = {
    'One-page waitlist': 'I’ll have a first draft ready by Tuesday.',
    'Full product site': 'I’ll block out the next three weeks around it.',
    'Newsletter swaps': 'I’ll draft a short pitch for three newsletters.',
    'Referral reward': 'I’ll write the invite your readers will share.',
    'Part-time contractor': 'I’ll outline the first project for them.',
    'Full-time hire': 'I’ll draft the job description.',
    'Try a small version': 'I’ll break that into three steps for today.',
    'Research first': 'I’ll put together a short comparison.',
  }

  const followUpForDecision = (table: Table): Table => {
    const decision = table.conversation.decision
    if (!decision || decision.status !== 'resolved' || !decision.choice) {
      return table
    }

    let botId = table.botIds[0]
    let text = CUSTOM_FOLLOW_UP
    let choiceLabel = ''
    let plan: ReturnType<typeof planForChoice> = null
    if (decision.choice.kind === 'option') {
      const choice = decision.choice
      const option = decision.options.find((item) => item.id === choice.optionId)
      botId = option?.backerBotIds[0] ?? botId
      choiceLabel = option?.title ?? ''
      plan = option ? planForChoice(option.title) : null
      text = (option && FOLLOW_UPS[option.title]) || 'I’ll turn that choice into a first step.'
    } else {
      choiceLabel = decision.choice.text
    }

    const summary = {
      ...table.summary,
      shortLine: choiceLabel || table.summary.shortLine,
      facts: table.summary.facts.map((fact) =>
        fact.value === 'Open' ? { ...fact, value: choiceLabel || fact.value } : fact,
      ),
    }

    if (plan) {
      if (table.conversation.plan?.choiceLabel === plan.choiceLabel) {
        return { ...table, summary }
      }
      return {
        ...withConversation(table, { ...table.conversation, plan }),
        summary,
      }
    }

    const hasFollowUp = table.conversation.timeline.some(
      (entry) =>
        entry.kind === 'message' &&
        entry.message.kind === 'bot' &&
        entry.message.text === text,
    )
    if (hasFollowUp) {
      return table
    }

    const conversation = {
      ...table.conversation,
      timeline: [
        ...table.conversation.timeline,
        {
          kind: 'message' as const,
          message: {
            id: createId('msg'),
            kind: 'bot' as const,
            botId: botId ?? 'maya',
            text,
            createdAt: isoNow(),
          },
        },
      ],
    }
    return {
      ...withConversation(table, { ...conversation, plan: null }),
      summary,
    }
  }

  const settleDecision = (tableId: TableId) => {
    if (pausedUndoMs.has(tableId)) {
      return
    }
    const table = snapshot.tables.find((item) => item.id === tableId)
    if (!table) {
      return
    }
    const conversation = tickUndoWindow(table.conversation, now())
    if (conversation !== table.conversation) {
      replaceTable(followUpForDecision(withConversation(table, conversation)))
    }
  }

  const clearUndoTimer = (tableId: TableId) => {
    const existing = undoTimers.get(tableId)
    if (existing) {
      clearTimeout(existing)
      undoTimers.delete(tableId)
    }
  }

  const scheduleUndo = (tableId: TableId, delayMs = UNDO_WINDOW_MS) => {
    clearUndoTimer(tableId)
    pausedUndoMs.delete(tableId)
    const timer = setTimeout(() => {
      undoTimers.delete(tableId)
      settleDecision(tableId)
    }, delayMs)
    undoTimers.set(tableId, timer)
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
      scheduleUndo(table.id, remainingMs)
    }
  }

  const playableScenario = (prompt: string) => {
    const scenario = scenarioForPrompt(prompt)
    const available = new Set(snapshot.bots.map((bot) => bot.id))
    const botIds = scenario.botIds.filter((botId) => available.has(botId))
    return {
      ...scenario,
      botIds,
      openingBotId: botIds.includes(scenario.openingBotId)
        ? scenario.openingBotId
        : (botIds[0] ?? scenario.openingBotId),
    }
  }

  const userMessage = (text: string) => ({
    kind: 'message' as const,
    message: {
      id: createId('msg'),
      kind: 'user' as const,
      text,
      createdAt: isoNow(),
    },
  })

  const startTable = (prompt: string): Table => {
    const fact = isFactQuestion(prompt) && snapshot.bots.some((bot) => bot.id === 'sam')
    let conversation = createEmptyConversation([])
    conversation = {
      ...conversation,
      pendingTurns: fact
        ? [
            { kind: 'join', botId: 'sam' },
            { kind: 'botMessage', botId: 'sam', text: FACT_REPLY },
          ]
        : openingTurnsForScenario(playableScenario(prompt)),
      timeline: [userMessage(prompt)],
    }
    if (autoAdvance) {
      conversation = runPendingTurns(conversation, isoNow())
    }
    const scenario = fact ? null : playableScenario(prompt)
    return {
      id: createId('table'),
      title: fact ? titleFromGeneralPrompt(prompt) : scenario!.title,
      prompt,
      botIds: conversation.seatedBotIds,
      summary: fact
        ? { shortLine: '', facts: [] }
        : scenario!.summary,
      conversation,
      updatedAt: isoNow(),
      lastPreview: prompt,
      awaitingScenario: fact,
    }
  }

  const continueFactTable = (table: Table, text: string): Table => {
    const trimmed = text.trim()
    if (!trimmed) {
      return table
    }
    const timeline = [...table.conversation.timeline, userMessage(trimmed)]
    if (isFactQuestion(trimmed)) {
      const conversation = {
        ...table.conversation,
        timeline,
        pendingTurns: table.botIds.includes('sam')
          ? [{ kind: 'botMessage' as const, botId: 'sam', text: FACT_REPLY }]
          : [],
        phase: table.botIds.includes('sam') ? ('discussing' as const) : table.conversation.phase,
      }
      return withConversation({ ...table, prompt: trimmed }, conversation)
    }

    const scenario = playableScenario(trimmed)
    const kept = table.conversation.seatedBotIds.filter((botId) =>
      scenario.botIds.includes(botId),
    )
    let conversation = createEmptyConversation(kept)
    conversation = {
      ...conversation,
      botsArrived: kept.length > 0,
      phase: 'joining',
      timeline,
      pendingTurns: openingTurnsForScenario(scenario),
    }
    return {
      ...table,
      title: table.titleEdited ? table.title : scenario.title,
      prompt: trimmed,
      botIds: conversation.seatedBotIds,
      summary: scenario.summary,
      conversation,
      awaitingScenario: false,
      updatedAt: isoNow(),
      lastPreview: trimmed,
    }
  }

  persist()
  restoreUndoWindows()
  if (!autoAdvance) {
    for (const table of snapshot.tables) {
      scheduleTurns(table.id)
    }
  }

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
      const table = startTable(trimmed)
      snapshot = { ...snapshot, tables: [table, ...snapshot.tables] }
      persist()
      notify(table)
      scheduleTurns(table.id)
      return table
    },

    async renameTable(tableId, title) {
      const table = getTableOrThrow(tableId)
      const trimmed = normalizeTableTitle(title)
      if (!trimmed) {
        throw new Error('Use 1 to 40 characters.')
      }
      const next = { ...table, title: trimmed, titleEdited: true, updatedAt: isoNow() }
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

    async createBot(draft, tableId, replaceBotId) {
      const bot: Bot = {
        id: createId('bot'),
        name: draft.name,
        job: draft.job,
        role: draft.role?.trim() ?? '',
        personality: draft.personality,
        look: draft.look,
      }
      snapshot = { ...snapshot, bots: [...snapshot.bots, bot] }
      persist()
      try {
        if (tableId && replaceBotId) {
          await this.replaceBot(tableId, replaceBotId, bot.id)
        } else if (tableId) {
          await this.addBot(tableId, bot.id)
        }
      } catch (error) {
        snapshot = {
          ...snapshot,
          bots: snapshot.bots.filter((item) => item.id !== bot.id),
        }
        persist()
        throw error
      }
      return bot
    },

    async editBot(botId, draft: BotDraft) {
      const existing = snapshot.bots.find((bot) => bot.id === botId)
      if (!existing) {
        throw new Error(`Bot ${botId} was not found`)
      }
      const bot = {
        ...existing,
        ...draft,
        role: draft.role ?? existing.role,
      }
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
      if (table.awaitingScenario) {
        const next = continueFactTable(table, text)
        replaceTable(next)
        if (autoAdvance && next.conversation.pendingTurns.length > 0) {
          const advanced = withConversation(
            next,
            runPendingTurns(next.conversation, isoNow()),
          )
          replaceTable(advanced)
          return advanced
        }
        scheduleTurns(tableId)
        return next
      }
      const next = withConversation(
        table,
        interject(table.conversation, text, isoNow(), replyIndex),
      )
      replyIndex += 1
      replaceTable(next)
      if (autoAdvance && next.conversation.pendingTurns.length > 0) {
        const advanced = withConversation(
          next,
          runPendingTurns(next.conversation, isoNow()),
        )
        replaceTable(advanced)
        return advanced
      }
      scheduleTurns(tableId)
      return next
    },

    async stopConversation(tableId) {
      const table = getTableOrThrow(tableId)
      const timer = turnTimers.get(tableId)
      if (timer) {
        clearTimeout(timer)
        turnTimers.delete(tableId)
      }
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
      scheduleTurns(tableId)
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
      clearUndoTimer(tableId)
      pausedUndoMs.delete(tableId)
      settleDecision(tableId)
      const table = getTableOrThrow(tableId)
      const next = withConversation(table, {
        ...undoOpenDecision(table.conversation, now()),
        plan: null,
      })
      replaceTable(next)
      return next
    },

    async pauseDecisionUndo(tableId) {
      const table = getTableOrThrow(tableId)
      const decision = table.conversation.decision
      if (decision?.status !== 'pending' || decision.undoExpiresAt === undefined) {
        return table
      }
      if (!pausedUndoMs.has(tableId)) {
        pausedUndoMs.set(tableId, Math.max(0, decision.undoExpiresAt - now()))
        clearUndoTimer(tableId)
      }
      return table
    },

    async resumeDecisionUndo(tableId) {
      const remaining = pausedUndoMs.get(tableId)
      const table = getTableOrThrow(tableId)
      if (remaining === undefined) {
        return table
      }
      pausedUndoMs.delete(tableId)
      const decision = table.conversation.decision
      if (decision?.status !== 'pending') {
        return table
      }
      const nextDecision = {
        ...decision,
        undoExpiresAt: now() + remaining,
      }
      const next = withConversation(table, {
        ...table.conversation,
        decision: nextDecision,
      })
      replaceTable(next)
      if (remaining <= 0) {
        settleDecision(tableId)
        return snapshot.tables.find((item) => item.id === tableId) ?? next
      }
      scheduleUndo(tableId, remaining)
      return next
    },

    subscribeToTable(tableId, listener) {
      const current = listeners.get(tableId) ?? new Set()
      current.add(listener)
      listeners.set(tableId, current)
      return () => {
        current.delete(listener)
      }
    },
  }
}
