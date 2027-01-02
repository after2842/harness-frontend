import {
  advanceConversation,
  appendStoppedBotTurn,
  chooseOpenDecision,
  createEmptyConversation,
  interject,
  isAwaitingScenario,
  removeBotFromConversation,
  resumeConversation,
  runPendingTurns,
  setAskOnlyBot,
  stopConversation,
  type BotTurnCommit,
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
import { SAM_BOT_ID, UNDO_WINDOW_MS } from '@/lib/constants'
import { createId } from '@/lib/ids'
import { parseStreamEvent, type StreamEvent } from '@/services/contracts/streamEvents'
import type { RoundtableService } from '@/services/roundtableService'
import type {
  Bot,
  BotDraft,
  ConversationState,
  DecisionOption,
  MessagePart,
  PendingTurn,
  RoundtableSnapshot,
  Table,
  TableId,
} from '@/services/types'
import { MAX_BOTS_PER_TABLE } from '@/features/bots/model/constants'
import { createFreshSnapshot } from './seed'
import { neutralReply } from './replies'
import {
  CUSTOM_FOLLOW_UP,
  FACT_CHIPS,
  FACT_REPLY,
  isFactQuestion,
  metadataForOptionTitle,
  openingTurnsForScenario,
  planForChoice,
  scenarioForPrompt,
  titleFromGeneralPrompt,
} from './scenarios'
import { migrateSnapshot } from './snapshotSchema'
import { textPartFor, withBotMessageParts } from '@/features/conversation/model/messageParts'
import type { SnapshotStorage } from './storage'

export const JOIN_DELAY_MS = 320
export const LINE_DELAY_MS = 3_000
export const TURN_DELAY_MS = 700
export const STREAM_STEP_MS = 450

export type MockPacing = 'instant' | 'timed'

export type MockServiceOptions = {
  storage?: SnapshotStorage
  now?: () => number
  pacing?: MockPacing
}

function cloneSnapshot(snapshot: RoundtableSnapshot): RoundtableSnapshot {
  return structuredClone(snapshot)
}

export function createMockRoundtableService(
  options: MockServiceOptions = {},
): RoundtableService {
  const now = options.now ?? (() => Date.now())
  const pacing = options.pacing ?? 'instant'
  const instant = pacing === 'instant'
  const storage = options.storage
  let snapshot = cloneSnapshot(
    migrateSnapshot(storage?.read() ?? createFreshSnapshot()),
  )
  const undoTimers = new Map<TableId, ReturnType<typeof setTimeout>>()
  const pausedUndoMs = new Map<TableId, number>()
  const turnTimers = new Map<TableId, ReturnType<typeof setTimeout>>()
  const listeners = new Map<TableId, Set<(table: Table) => void>>()
  const streamListeners = new Map<TableId, Set<(event: StreamEvent) => void>>()
  const streamAborts = new Map<TableId, AbortController>()
  const streamSeq = new Map<TableId, number>()
  const activeStreams = new Map<
    TableId,
    {
      botId: string
      messageId: string
      turnId: string
      parts: MessagePart[]
      text: string
      startedAt: number
    }
  >()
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

  const delayBeforeTurn = (table: Table) => {
    const turn = table.conversation.pendingTurns[0]
    if (!turn) {
      return TURN_DELAY_MS
    }
    if (turn.kind === 'join') {
      return JOIN_DELAY_MS
    }
    if (turn.kind === 'discussionLine' || turn.kind === 'openDecision') {
      return LINE_DELAY_MS
    }
    if (turn.kind === 'endDiscussion') {
      const discussion = table.conversation.discussions[turn.discussionId]
      if (discussion && discussion.lines.length > 0) {
        return LINE_DELAY_MS
      }
    }
    return TURN_DELAY_MS
  }

  const revealFactSuggestions = (table: Table): Table => {
    if (table.conversation.suggestions === undefined) {
      return table
    }
    const replied = table.conversation.timeline.some(
      (entry) =>
        entry.kind === 'message' &&
        entry.message.kind === 'bot' &&
        entry.message.text === FACT_REPLY,
    )
    if (!replied || table.conversation.suggestions.length > 0) {
      return table
    }
    return {
      ...table,
      conversation: {
        ...table.conversation,
        suggestions: [...FACT_CHIPS],
      },
    }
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
    return revealFactSuggestions(next)
  }

  const scheduleTurns = (tableId: TableId) => {
    if (instant) {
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
      void playNextTurn(tableId)
    }, delayBeforeTurn(table))
    turnTimers.set(tableId, timer)
  }

  const emitStream = (event: StreamEvent) => {
    const parsed = parseStreamEvent(event)
    if (!parsed) {
      return
    }
    for (const listener of streamListeners.get(parsed.tableId) ?? []) {
      listener(parsed)
    }
  }

  const nextSeq = (tableId: TableId) => {
    const seq = (streamSeq.get(tableId) ?? 0) + 1
    streamSeq.set(tableId, seq)
    return seq
  }

  const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => resolve(), ms)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          reject(new DOMException('Aborted', 'AbortError'))
        },
        { once: true },
      )
    })

  const playBotStream = async (
    tableId: TableId,
    botId: string,
    text: string,
    kind: 'botMessage' | 'reply',
    signal: AbortSignal,
  ): Promise<BotTurnCommit> => {
    const turnId = createId('turn')
    const messageId = createId('msg')
    const startedAt = now()
    const parts: MessagePart[] = [
      {
        type: 'reasoning',
        id: `${messageId}-reasoning`,
        text: '',
        done: false,
      },
      textPartFor(messageId, ''),
    ]
    activeStreams.set(tableId, {
      botId,
      messageId,
      turnId,
      parts,
      text: '',
      startedAt,
    })
    const envelope = () => ({
      id: createId('evt'),
      seq: nextSeq(tableId),
      tableId,
    })
    const remember = () => {
      const current = activeStreams.get(tableId)
      if (current) {
        activeStreams.set(tableId, { ...current, parts: [...parts], text: current.text })
      }
    }
    emitStream({ ...envelope(), type: 'turn.start', turnId, botId })
    emitStream({
      ...envelope(),
      type: 'reasoning.delta',
      turnId,
      text: 'Checking what the table already knows.',
    })
    parts[0] = {
      type: 'reasoning',
      id: `${messageId}-reasoning`,
      text: 'Checking what the table already knows.',
      done: false,
    }
    remember()
    await wait(STREAM_STEP_MS, signal)
    const reasoningMs = Math.max(STREAM_STEP_MS, now() - startedAt)
    emitStream({ ...envelope(), type: 'reasoning.done', turnId, durationMs: reasoningMs })
    parts[0] = {
      type: 'reasoning',
      id: `${messageId}-reasoning`,
      text: 'Checking what the table already knows.',
      done: true,
      durationMs: reasoningMs,
    }
    remember()

    const runTool = async (
      name: string,
      label: string,
      args: string,
      result: { summary: string; ok: true } | { errorMessage: string },
    ) => {
      const callId = createId('call')
      emitStream({ ...envelope(), type: 'tool.start', turnId, callId, name, label })
      parts.push({ type: 'tool', id: callId, callId, name, label, args: '' })
      remember()
      await wait(STREAM_STEP_MS, signal)
      emitStream({ ...envelope(), type: 'tool.args.delta', callId, text: args })
      const tool = parts.find((part) => part.type === 'tool' && part.callId === callId)
      if (tool && tool.type === 'tool') {
        tool.args = args
      }
      remember()
      if ('errorMessage' in result) {
        emitStream({
          ...envelope(),
          type: 'tool.error',
          callId,
          userMessage: result.errorMessage,
        })
        if (tool && tool.type === 'tool') {
          tool.errorMessage = result.errorMessage
          tool.ok = false
        }
      } else {
        emitStream({
          ...envelope(),
          type: 'tool.result',
          callId,
          summary: result.summary,
          ok: true,
        })
        if (tool && tool.type === 'tool') {
          tool.summary = result.summary
          tool.ok = true
        }
      }
      remember()
    }

    if (kind === 'botMessage' && botId === 'maya') {
      await runTool('search', 'Searching the web', 'waitlist tools', {
        summary: '5 results',
        ok: true,
      })
      await runTool('read', 'Reading stripe.com/pricing', 'stripe.com/pricing', {
        summary: 'Opened the pricing page.',
        ok: true,
      })
    } else if (kind === 'reply') {
      await runTool('open', 'Opening stripe.com', 'stripe.com', {
        errorMessage: 'Couldn’t open stripe.com. Answered without it.',
      })
    }

    const chunkSize = 24
    let streamed = ''
    for (let index = 0; index < text.length; index += chunkSize) {
      await wait(16, signal)
      const chunk = text.slice(index, index + chunkSize)
      streamed += chunk
      emitStream({
        ...envelope(),
        type: 'message.delta',
        turnId,
        text: chunk,
      })
      const textPart = parts.find((part) => part.type === 'text')
      if (textPart && textPart.type === 'text') {
        textPart.text = streamed
      }
      const current = activeStreams.get(tableId)
      if (current) {
        activeStreams.set(tableId, { ...current, parts: [...parts], text: streamed })
      }
    }
    emitStream({ ...envelope(), type: 'message.done', turnId, messageId })
    emitStream({ ...envelope(), type: 'turn.end', turnId, reason: 'complete' })
    activeStreams.delete(tableId)
    return {
      id: messageId,
      parts,
      text: streamed,
      workDurationMs: Math.max(1, now() - startedAt),
    }
  }

  const deferReplyForStream = (conversation: ConversationState): ConversationState => {
    const last = conversation.timeline.at(-1)
    if (last?.kind !== 'message' || last.message.kind !== 'bot') {
      return conversation
    }
    return {
      ...conversation,
      phase: 'discussing',
      timeline: conversation.timeline.slice(0, -1),
      pendingTurns: [
        { kind: 'reply', botId: last.message.botId, text: last.message.text },
        ...conversation.pendingTurns,
      ],
    }
  }

  const playNextTurn = async (tableId: TableId) => {
    const current = snapshot.tables.find((item) => item.id === tableId)
    if (!current || current.conversation.phase === 'stopped') {
      return
    }
    const turn = current.conversation.pendingTurns[0]
    let commit: BotTurnCommit | undefined
    if (turn && (turn.kind === 'botMessage' || turn.kind === 'reply')) {
      const controller = new AbortController()
      streamAborts.set(tableId, controller)
      try {
        commit = await playBotStream(
          tableId,
          turn.botId,
          turn.text,
          turn.kind,
          controller.signal,
        )
      } catch {
        streamAborts.delete(tableId)
        const active = activeStreams.get(tableId)
        if (active) {
          emitStream({
            id: createId('evt'),
            seq: nextSeq(tableId),
            tableId,
            type: 'turn.end',
            turnId: active.turnId,
            reason: 'stopped',
          })
        }
        return
      }
      streamAborts.delete(tableId)
    }
    const latest = snapshot.tables.find((item) => item.id === tableId)
    if (!latest || latest.conversation.phase === 'stopped') {
      return
    }
    const pending = latest.conversation.pendingTurns[0]
    if (
      turn &&
      pending &&
      (pending.kind !== turn.kind ||
        ('botId' in pending && 'botId' in turn && pending.botId !== turn.botId) ||
        ('text' in pending && 'text' in turn && pending.text !== turn.text))
    ) {
      scheduleTurns(tableId)
      return
    }
    const conversation = advanceConversation(latest.conversation, isoNow(), commit)
    replaceTable(withConversation(latest, conversation))
    scheduleTurns(tableId)
  }

  const chosenOption = (table: Table): DecisionOption | undefined => {
    const decision = table.conversation.decision
    if (!decision?.choice || decision.choice.kind !== 'option') {
      return undefined
    }
    const optionId = decision.choice.optionId
    return decision.options.find((item) => item.id === optionId)
  }

  const summaryAfterChoice = (
    table: Table,
    choiceLabel: string,
    option?: DecisionOption,
  ) => {
    const factUpdates = option?.factUpdates ?? {}
    const facts = table.summary.facts.map((fact) => {
      const updated = factUpdates[fact.label]
      if (updated) {
        return { ...fact, value: updated }
      }
      if (fact.value === 'Open') {
        return { ...fact, value: choiceLabel || fact.value }
      }
      return fact
    })
    return {
      shortLine: option?.chosenShortLine || choiceLabel || table.summary.shortLine,
      facts,
    }
  }

  const followUpForDecision = (table: Table): Table => {
    const decision = table.conversation.decision
    if (!decision || decision.status !== 'resolved' || !decision.choice) {
      return table
    }

    const option = chosenOption(table)
    const metadata = option ? metadataForOptionTitle(option.title) : null
    const resolvedOption = option
      ? {
          ...option,
          followUp: option.followUp ?? metadata?.followUp,
          plan: option.plan ?? metadata?.plan,
          factUpdates: option.factUpdates ?? metadata?.factUpdates,
          chosenShortLine: option.chosenShortLine ?? metadata?.chosenShortLine,
        }
      : undefined
    const choiceLabel =
      decision.choice.kind === 'option'
        ? (resolvedOption?.title ?? '')
        : decision.choice.text
    const plan = resolvedOption?.plan
      ? structuredClone(resolvedOption.plan)
      : resolvedOption
        ? planForChoice(resolvedOption.title)
        : null
    const summary = summaryAfterChoice(table, choiceLabel, resolvedOption)
    const seatedFollowUpBot =
      resolvedOption?.backerBotIds.find((botId) => table.botIds.includes(botId)) ??
      table.botIds[0]
    const text =
      decision.choice.kind === 'custom'
        ? CUSTOM_FOLLOW_UP
        : (resolvedOption?.followUp ?? 'I’ll turn that choice into a first step.')

    if (plan) {
      if (decision.plan?.choiceLabel === plan.choiceLabel) {
        return { ...table, summary }
      }
      return {
        ...withConversation(table, {
          ...table.conversation,
          decision: { ...decision, plan },
          plan,
        }),
        summary,
      }
    }

    if (!seatedFollowUpBot) {
      return { ...table, summary }
    }

    const hasFollowUp = table.conversation.timeline.some(
      (entry) =>
        entry.kind === 'message' &&
        entry.message.kind === 'bot' &&
        entry.message.text === text,
    )
    if (hasFollowUp) {
      return { ...table, summary }
    }

    const conversation = {
      ...table.conversation,
      decision: { ...decision, plan: null },
      plan: null,
      timeline: [
        ...table.conversation.timeline,
        {
          kind: 'message' as const,
          message: withBotMessageParts({
            id: createId('msg'),
            kind: 'bot' as const,
            botId: seatedFollowUpBot,
            text,
            createdAt: isoNow(),
          }),
        },
      ],
    }
    return {
      ...withConversation(table, conversation),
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
    const fact =
      isFactQuestion(prompt) && snapshot.bots.some((bot) => bot.id === SAM_BOT_ID)
    let conversation = createEmptyConversation([])
    conversation = {
      ...conversation,
      pendingTurns: fact
        ? [
            { kind: 'join', botId: SAM_BOT_ID },
            { kind: 'botMessage', botId: SAM_BOT_ID, text: FACT_REPLY },
          ]
        : openingTurnsForScenario(playableScenario(prompt)),
      timeline: [userMessage(prompt)],
      suggestions: fact ? [] : undefined,
    }
    if (instant) {
      conversation = runPendingTurns(conversation, isoNow())
    }
    const scenario = fact ? null : playableScenario(prompt)
    const table: Table = {
      id: createId('table'),
      title: fact
        ? titleFromGeneralPrompt(prompt)
        : (scenario?.title ?? titleFromGeneralPrompt(prompt)),
      prompt,
      botIds: conversation.seatedBotIds,
      summary: fact ? { shortLine: '', facts: [] } : (scenario?.summary ?? { shortLine: '', facts: [] }),
      conversation,
      updatedAt: isoNow(),
      lastPreview: prompt,
    }
    return revealFactSuggestions(table)
  }

  const factAnswerBotId = (table: Table): string | null => {
    const pendingJoin = table.conversation.pendingTurns.find(
      (turn) => turn.kind === 'join',
    )
    if (
      table.botIds.includes(SAM_BOT_ID) ||
      (pendingJoin?.kind === 'join' && pendingJoin.botId === SAM_BOT_ID)
    ) {
      return SAM_BOT_ID
    }
    return table.botIds[0] ?? (pendingJoin?.kind === 'join' ? pendingJoin.botId : null)
  }

  const continueFactTable = (table: Table, text: string): Table => {
    const trimmed = text.trim()
    if (!trimmed) {
      return table
    }
    const timeline = [...table.conversation.timeline, userMessage(trimmed)]
    if (isFactQuestion(trimmed)) {
      const botId = factAnswerBotId(table)
      const replyTurns: PendingTurn[] = botId
        ? [{ kind: 'botMessage', botId, text: FACT_REPLY }]
        : []
      const conversation = {
        ...table.conversation,
        timeline,
        pendingTurns: [...table.conversation.pendingTurns, ...replyTurns],
        phase:
          replyTurns.length > 0 || table.conversation.pendingTurns.length > 0
            ? ('discussing' as const)
            : table.conversation.phase,
        suggestions: table.conversation.suggestions ?? [],
      }
      return withConversation({ ...table, prompt: trimmed }, conversation)
    }

    const scenario = playableScenario(trimmed)
    const kept = [...table.conversation.seatedBotIds]
    const extraJoins = scenario.botIds.filter((botId) => !kept.includes(botId))
    const seatedAfter = [...kept]
    for (const botId of extraJoins) {
      if (seatedAfter.length >= MAX_BOTS_PER_TABLE) {
        break
      }
      seatedAfter.push(botId)
    }
    const continuing = {
      ...scenario,
      botIds: seatedAfter,
      openingBotId: seatedAfter.includes(scenario.openingBotId)
        ? scenario.openingBotId
        : (seatedAfter[0] ?? scenario.openingBotId),
    }
    const joinTurns = openingTurnsForScenario(continuing, kept)
    let conversation = createEmptyConversation(kept)
    conversation = {
      ...conversation,
      botsArrived: kept.length > 0,
      phase: kept.length > 0 && joinTurns.every((turn) => turn.kind !== 'join')
        ? 'discussing'
        : 'joining',
      timeline,
      pendingTurns: joinTurns,
      suggestions: undefined,
    }
    return {
      ...table,
      title: table.titleEdited ? table.title : continuing.title,
      prompt: trimmed,
      botIds: conversation.seatedBotIds,
      summary: continuing.summary,
      conversation,
      updatedAt: isoNow(),
      lastPreview: trimmed,
    }
  }

  persist()
  restoreUndoWindows()
  if (!instant) {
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
      if (isAwaitingScenario(table.conversation)) {
        const next = continueFactTable(table, text)
        replaceTable(next)
        if (instant && next.conversation.pendingTurns.length > 0) {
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
      const replied = interject(
        table.conversation,
        text,
        isoNow(),
        neutralReply(replyIndex),
      )
      const next = withConversation(
        table,
        instant ? replied : deferReplyForStream(replied),
      )
      replyIndex += 1
      replaceTable(next)
      if (instant && next.conversation.pendingTurns.length > 0) {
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
      streamAborts.get(tableId)?.abort()
      streamAborts.delete(tableId)
      const active = activeStreams.get(tableId)
      activeStreams.delete(tableId)
      if (active) {
        emitStream({
          id: createId('evt'),
          seq: nextSeq(tableId),
          tableId,
          type: 'message.done',
          turnId: active.turnId,
          messageId: active.messageId,
        })
        emitStream({
          id: createId('evt'),
          seq: nextSeq(tableId),
          tableId,
          type: 'turn.end',
          turnId: active.turnId,
          reason: 'stopped',
        })
      }
      let conversation = stopConversation(table.conversation)
      if (active && (active.text || active.parts.some((part) => part.type !== 'text'))) {
        conversation = appendStoppedBotTurn(
          conversation,
          active.botId,
          {
            id: active.messageId,
            parts: active.parts,
            text: active.text,
            stopped: true,
            workDurationMs: Math.max(1, now() - active.startedAt),
          },
          isoNow(),
        )
      }
      const next = withConversation(table, conversation)
      replaceTable(next)
      return next
    },

    async resumeConversation(tableId) {
      const table = getTableOrThrow(tableId)
      let conversation = resumeConversation(table.conversation)
      if (instant) {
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
      const remaining = pausedUndoMs.get(tableId)
      let table = getTableOrThrow(tableId)
      if (remaining !== undefined && table.conversation.decision) {
        table = withConversation(table, {
          ...table.conversation,
          decision: {
            ...table.conversation.decision,
            undoExpiresAt: now() + remaining,
          },
        })
        replaceTable(table)
      }

      const windowOpen =
        table.conversation.decision?.status === 'pending' &&
        (remaining !== undefined
          ? remaining > 0
          : table.conversation.decision.undoExpiresAt !== undefined &&
            now() < table.conversation.decision.undoExpiresAt)

      clearUndoTimer(tableId)
      pausedUndoMs.delete(tableId)

      if (!windowOpen) {
        settleDecision(tableId)
        return getTableOrThrow(tableId)
      }

      const undone = undoOpenDecision(table.conversation, now())
      const next = withConversation(table, {
        ...undone,
        plan: undone.decision?.status === 'open' ? null : table.conversation.plan,
        decision:
          undone.decision && undone.decision.status === 'open'
            ? { ...undone.decision, plan: null }
            : undone.decision,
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

    subscribeToStream(tableId, listener) {
      const current = streamListeners.get(tableId) ?? new Set()
      current.add(listener)
      streamListeners.set(tableId, current)
      return () => {
        current.delete(listener)
      }
    },
  }
}
