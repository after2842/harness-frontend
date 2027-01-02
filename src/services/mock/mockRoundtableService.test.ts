import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY, UNDO_WINDOW_MS } from '@/lib/constants'
import { createLocalStorage, createMemoryStorage } from './storage'
import {
  createMockRoundtableService,
  JOIN_DELAY_MS,
  LINE_DELAY_MS,
} from './mockRoundtableService'
import { createSeedSnapshot } from './seed'

describe('mock Roundtable service', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('seeds the locked example tables and bots', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const tables = await service.listTables()
    const bots = await service.listBots()
    expect(tables.map((table) => table.title)).toEqual([
      'Product launch',
      'Newsletter',
      'Hiring',
      'Home budget',
    ])
    expect(bots.map((bot) => bot.name)).toEqual([
      'Maya',
      'Theo',
      'Iris',
      'Otis',
      'Wren',
      'Leo',
      'Sam',
    ])
    expect(bots.find((bot) => bot.id === 'otis')?.personality).toBe('Calm')
    expect(bots.find((bot) => bot.id === 'leo')?.personality).toBe('Direct')
    const launch = await service.getTable('table_launch')
    expect(launch?.conversation.decision?.question).toBe(
      'Which launch page should we plan for?',
    )
  })

  it('keeps bots after a table is deleted', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    await service.deleteTable('table_launch')
    expect(await service.getTable('table_launch')).toBeNull()
    expect((await service.listBots()).some((bot) => bot.id === 'maya')).toBe(true)
  })

  it('applies bot edits across every table', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    await service.editBot('maya', {
      name: 'Maya Chen',
      role: 'Planner',
      job: 'Turns big goals into a week-by-week plan.',
      personality: 'Warm',
      look: { shape: 'circle', outlined: false },
    })
    const maya = await service.getBot('maya')
    expect(maya?.name).toBe('Maya Chen')
    const hiring = await service.getTable('table_hiring')
    expect(hiring?.botIds).toContain('maya')
  })

  it('keeps past messages after every bot is removed from a table', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const before = await service.getTable('table_launch')
    for (const botId of before?.botIds ?? []) {
      await service.removeBot('table_launch', botId)
    }
    const after = await service.getTable('table_launch')
    expect(after?.botIds).toEqual([])
    expect(after?.conversation.timeline).toEqual(before?.conversation.timeline)
    expect(after?.conversation.discussions).toEqual(before?.conversation.discussions)
  })

  it('treats composer messages as chat while a decision is open', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const afterChat = await service.sendMessage({
      tableId: 'table_launch',
      text: 'A single landing page with a waitlist form',
    })
    expect(afterChat.conversation.decision?.status).toBe('open')

    const afterCustom = await service.customAnswerDecision(
      'table_launch',
      'A single landing page with a waitlist form',
    )
    expect(afterCustom.conversation.decision?.status).toBe('pending')
  })

  it('searches tables and bots by the visible labels', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    expect((await service.listTables('launch')).map((table) => table.title)).toEqual([
      'Product launch',
    ])
    expect((await service.listBots('copywriter')).map((bot) => bot.name)).toEqual([
      'Wren',
    ])
    expect(await service.listTables('no-such-table')).toEqual([])
  })

  it('restores mock state from storage after a reload', async () => {
    const storage = createMemoryStorage(createSeedSnapshot())
    const first = createMockRoundtableService({ storage })
    await first.renameTable('table_newsletter', 'Weekly letter')

    const reloaded = createMockRoundtableService({ storage })
    const table = await reloaded.getTable('table_newsletter')
    expect(table?.title).toBe('Weekly letter')
  })

  it('persists mock state in localStorage', async () => {
    localStorage.removeItem(STORAGE_KEY)
    const seeded = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const snapshot = {
      bots: await seeded.listBots(),
      tables: await Promise.all(
        (await seeded.listTables()).map(async (item) => {
          const table = await seeded.getTable(item.id)
          if (!table) {
            throw new Error('Seed table missing')
          }
          return table
        }),
      ),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    const first = createMockRoundtableService({ storage: createLocalStorage() })
    await first.renameTable('table_hiring', 'First hire')

    const reloaded = createMockRoundtableService({ storage: createLocalStorage() })
    expect((await reloaded.getTable('table_hiring'))?.title).toBe('First hire')
  })

  it('does not undo a restored choice after the undo window expires', async () => {
    let current = 1_000
    const storage = createMemoryStorage(createSeedSnapshot())
    const first = createMockRoundtableService({
      storage,
      now: () => current,
    })
    await first.chooseDecision('table_launch', 'opt_waitlist')

    current = 1_000 + UNDO_WINDOW_MS
    const reloaded = createMockRoundtableService({
      storage,
      now: () => current,
    })
    const afterUndo = await reloaded.undoDecision('table_launch')
    expect(afterUndo.conversation.decision?.status).toBe('resolved')
  })

  it('rejects adding a bot once the table is at the seat limit', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    await service.addBot('table_launch', 'otis')
    await service.addBot('table_launch', 'wren')
    await service.addBot('table_launch', 'leo')
    await expect(service.addBot('table_launch', 'sam')).rejects.toThrow(
      'This table already has 6 bots.',
    )
  })

  it('keeps Move to Lisbon on the general scenario', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const table = await service.createTable({ prompt: 'Move to Lisbon' })
    expect(table.conversation.suggestions).toBeUndefined()
    expect(table.botIds).toEqual(['maya', 'theo', 'sam'])
    expect(table.conversation.decision?.question).toBe('How do you want to start?')
  })

  it('answers a fact question with Sam and starts a scenario from a chip', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const table = await service.createTable({ prompt: 'What is photosynthesis?' })
    expect(table.conversation.suggestions).toEqual([
      'Grow my newsletter',
      'Make my first hire',
    ])
    expect(table.botIds).toEqual(['sam'])
    expect(table.conversation.decision).toBeNull()
    expect(table.summary.facts).toEqual([])
    const reply = table.conversation.timeline.at(-1)
    expect(reply?.kind).toBe('message')
    if (reply?.kind === 'message' && reply.message.kind === 'bot') {
      expect(reply.message.text).toContain('sample answers')
    }

    const again = await service.sendMessage({
      tableId: table.id,
      text: 'Who is Ada Lovelace?',
    })
    expect(again.conversation.suggestions).toEqual([
      'Grow my newsletter',
      'Make my first hire',
    ])
    expect(again.botIds).toEqual(['sam'])

    const started = await service.sendMessage({
      tableId: table.id,
      text: 'Grow my newsletter',
    })
    expect(started.conversation.suggestions).toBeUndefined()
    expect(started.title).toBe('Newsletter growth')
    expect(started.botIds).toEqual(expect.arrayContaining(['wren', 'maya', 'sam']))
    expect(started.botIds).toHaveLength(3)
    expect(started.conversation.decision?.question).toBe(
      'How should we grow this month?',
    )
  })

  it('keeps a renamed fact table title when a scenario starts', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const table = await service.createTable({ prompt: 'How does rain form?' })
    await service.renameTable(table.id, 'Weather notes')
    const started = await service.sendMessage({
      tableId: table.id,
      text: 'Make my first hire',
    })
    expect(started.title).toBe('Weather notes')
    expect(started.conversation.decision?.question).toBe(
      'How should we make the first hire?',
    )
  })

  it('shows a newsletter plan after undo ends and keeps it after reload', async () => {
    let current = 5_000
    const storage = createMemoryStorage(createSeedSnapshot())
    const service = createMockRoundtableService({
      storage,
      now: () => current,
    })
    const table = await service.createTable({
      prompt: 'Help me grow my newsletter',
    })
    const option = table.conversation.decision?.options.find(
      (item) => item.title === 'Newsletter swaps',
    )
    expect(option).toBeTruthy()
    await service.chooseDecision(table.id, option!.id)
    expect((await service.getTable(table.id))?.conversation.decision?.plan).toBeFalsy()

    current += UNDO_WINDOW_MS
    const settled = await service.getTable(table.id)
    expect(settled?.conversation.decision?.status).toBe('resolved')
    expect(settled?.conversation.decision?.plan?.choiceLabel).toBe('Newsletter swaps')
    expect(settled?.summary.shortLine).toBe(
      '1,000 readers · 1 month · Newsletter swaps',
    )
    expect(
      settled?.conversation.timeline.some(
        (entry) =>
          entry.kind === 'message' &&
          entry.message.kind === 'bot' &&
          entry.message.text === 'I’ll draft a short pitch for three newsletters.',
      ),
    ).toBe(false)

    const reloaded = createMockRoundtableService({
      storage,
      now: () => current,
    })
    expect(
      (await reloaded.getTable(table.id))?.conversation.decision?.plan?.leftOut,
    ).toBe('paid referral rewards')
  })

  it('keeps the launch follow-up and the custom one-line reply', async () => {
    let current = 8_000
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      now: () => current,
    })
    await service.chooseDecision('table_launch', 'opt_waitlist')
    current += UNDO_WINDOW_MS
    const launch = await service.getTable('table_launch')
    expect(launch?.conversation.decision?.plan).toBeFalsy()
    const followUp = launch?.conversation.timeline.at(-1)
    expect(followUp?.kind).toBe('message')
    if (followUp?.kind === 'message' && followUp.message.kind === 'bot') {
      expect(followUp.message.text).toBe('I’ll have a first draft ready by Tuesday.')
    }

    const customTable = await service.createTable({
      prompt: 'Help me grow my newsletter',
    })
    await service.customAnswerDecision(
      customTable.id,
      'Ask readers to forward one issue',
    )
    current += UNDO_WINDOW_MS
    const custom = await service.getTable(customTable.id)
    expect(custom?.conversation.decision?.plan).toBeFalsy()
    const customReply = custom?.conversation.timeline.at(-1)
    expect(customReply?.kind).toBe('message')
    if (customReply?.kind === 'message' && customReply.message.kind === 'bot') {
      expect(customReply.message.text).toBe('Got it. I’ll turn that into a first step.')
    }
  })

  it('does not let a removed bot reply', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    await service.removeBot('table_launch', 'maya')
    await service.askOnlyBot({ tableId: 'table_launch', botId: 'maya' })
    const table = await service.sendMessage({
      tableId: 'table_launch',
      text: 'Maya, can you take this?',
    })
    const last = table.conversation.timeline.at(-1)
    expect(last?.kind).toBe('message')
    if (last?.kind === 'message' && last.message.kind === 'bot') {
      expect(last.message.botId).not.toBe('maya')
    }
    expect(table.botIds).not.toContain('maya')
  })

  it('honors a paused undo remainder after the original deadline', async () => {
    let current = 1_000
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      now: () => current,
    })
    await service.chooseDecision('table_launch', 'opt_waitlist')
    await service.pauseDecisionUndo('table_launch')
    current += UNDO_WINDOW_MS + 1_000
    const undone = await service.undoDecision('table_launch')
    expect(undone.conversation.decision?.status).toBe('open')
  })

  it('resumes a paused undo window so the choice can still settle', async () => {
    let current = 2_000
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      now: () => current,
    })
    await service.chooseDecision('table_launch', 'opt_waitlist')
    await service.pauseDecisionUndo('table_launch')
    current += 2_000
    const resumed = await service.resumeDecisionUndo('table_launch')
    expect(resumed.conversation.decision?.undoExpiresAt).toBe(current + UNDO_WINDOW_MS)
    current += UNDO_WINDOW_MS
    const settled = await service.getTable('table_launch')
    expect(settled?.conversation.decision?.status).toBe('resolved')
  })

  it('keeps the plan when Undo arrives after the deadline', async () => {
    let current = 4_000
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      now: () => current,
    })
    const table = await service.createTable({
      prompt: 'Help me grow my newsletter',
    })
    const option = table.conversation.decision?.options.find(
      (item) => item.title === 'Newsletter swaps',
    )
    await service.chooseDecision(table.id, option!.id)
    current += UNDO_WINDOW_MS
    const settled = await service.getTable(table.id)
    expect(settled?.conversation.decision?.plan?.choiceLabel).toBe('Newsletter swaps')
    const afterUndo = await service.undoDecision(table.id)
    expect(afterUndo.conversation.decision?.status).toBe('resolved')
    expect(afterUndo.conversation.decision?.plan?.choiceLabel).toBe('Newsletter swaps')
  })

  it('picks a seated bot for the follow-up after a backer is removed', async () => {
    let current = 6_000
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      now: () => current,
    })
    await service.removeBot('table_launch', 'theo')
    await service.chooseDecision('table_launch', 'opt_waitlist')
    current += UNDO_WINDOW_MS
    const settled = await service.getTable('table_launch')
    const followUp = settled?.conversation.timeline.at(-1)
    expect(followUp?.kind).toBe('message')
    if (followUp?.kind === 'message' && followUp.message.kind === 'bot') {
      expect(settled?.botIds).toContain(followUp.message.botId)
      expect(followUp.message.botId).not.toBe('theo')
    }
  })

  it('keeps launch facts after a choice and fills hiring hours from the option', async () => {
    let current = 7_000
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      now: () => current,
    })
    await service.chooseDecision('table_launch', 'opt_waitlist')
    current += UNDO_WINDOW_MS
    const launch = await service.getTable('table_launch')
    expect(launch?.summary.shortLine).toBe('Mar 12 · $2,000 · One-page waitlist')
    expect(launch?.summary.facts).toEqual([
      { label: 'Launch date', value: 'March 12' },
      { label: 'Budget', value: '$2,000' },
      { label: 'Launch page', value: 'One-page waitlist' },
    ])

    const hiring = await service.createTable({ prompt: 'I need to make my first hire' })
    const contractor = hiring.conversation.decision?.options.find(
      (item) => item.title === 'Part-time contractor',
    )
    await service.chooseDecision(hiring.id, contractor!.id)
    current += UNDO_WINDOW_MS
    const hired = await service.getTable(hiring.id)
    expect(hired?.summary.facts.find((fact) => fact.label === 'Hours')?.value).toBe(
      '15 hrs/week',
    )
  })

  it('appends a second fact reply and keeps bots the user added', async () => {
    vi.useFakeTimers()
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      pacing: 'timed',
    })
    const table = await service.createTable({ prompt: 'What is photosynthesis?' })
    expect(table.conversation.pendingTurns.some((turn) => turn.kind === 'join')).toBe(
      true,
    )
    const again = await service.sendMessage({
      tableId: table.id,
      text: 'Who is Ada Lovelace?',
    })
    expect(
      again.conversation.pendingTurns.filter((turn) => turn.kind === 'join'),
    ).toHaveLength(1)
    expect(
      again.conversation.pendingTurns.filter((turn) => turn.kind === 'botMessage')
        .length,
    ).toBeGreaterThan(1)

    const ready = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const fact = await ready.createTable({ prompt: 'What is photosynthesis?' })
    await ready.addBot(fact.id, 'theo')
    const started = await ready.sendMessage({
      tableId: fact.id,
      text: 'Grow my newsletter',
    })
    expect(started.botIds).toEqual(expect.arrayContaining(['sam', 'theo']))
    expect(
      started.conversation.pendingTurns.some(
        (turn) => turn.kind === 'join' && turn.botId === 'sam',
      ),
    ).toBe(false)
  })

  it('lets a remaining bot answer a fact question after Sam is removed', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const table = await service.createTable({ prompt: 'What is photosynthesis?' })
    await service.addBot(table.id, 'maya')
    await service.removeBot(table.id, 'sam')
    const answered = await service.sendMessage({
      tableId: table.id,
      text: 'Who is Ada Lovelace?',
    })
    const last = answered.conversation.timeline.at(-1)
    expect(last?.kind).toBe('message')
    if (last?.kind === 'message' && last.message.kind === 'bot') {
      expect(last.message.botId).toBe('maya')
    }
  })

  it('still shows a newsletter plan for an older saved open decision', async () => {
    let current = 9_000
    const snapshot = createSeedSnapshot()
    const table = snapshot.tables.find((item) => item.id === 'table_launch')
    if (!table?.conversation.decision) {
      throw new Error('Seed launch decision missing')
    }
    table.title = 'Newsletter growth'
    table.prompt = 'Help me grow my newsletter'
    table.botIds = ['wren', 'maya', 'sam']
    table.summary = {
      shortLine: '1,000 readers · 1 month',
      facts: [
        { label: 'Goal', value: '1,000 readers' },
        { label: 'Timeframe', value: '1 month' },
        { label: 'Channel', value: 'Open' },
      ],
    }
    table.conversation = {
      ...table.conversation,
      seatedBotIds: ['wren', 'maya', 'sam'],
      decision: {
        id: 'dec_old',
        question: 'How should we grow this month?',
        status: 'open',
        options: [
          {
            id: 'opt_swaps',
            title: 'Newsletter swaps',
            detail: 'free · 2 hours a week',
            reason: 'Reaches people who already read newsletters.',
            backerBotIds: ['maya', 'sam'],
          },
        ],
      },
    }
    const storage = createMemoryStorage(snapshot)
    const service = createMockRoundtableService({
      storage,
      now: () => current,
    })
    await service.chooseDecision('table_launch', 'opt_swaps')
    current += UNDO_WINDOW_MS
    const settled = await service.getTable('table_launch')
    expect(settled?.conversation.decision?.plan?.choiceLabel).toBe('Newsletter swaps')
  })

  it('stops a live discussion when every bot is removed', async () => {
    vi.useFakeTimers()
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      pacing: 'timed',
    })
    const table = await service.createTable({
      prompt: 'We launch in 6 weeks with $2,000. Where do I start?',
    })
    await vi.advanceTimersByTimeAsync(JOIN_DELAY_MS * 4 + LINE_DELAY_MS)
    const discussing = await service.getTable(table.id)
    expect(discussing?.conversation.phase).toBe('discussing')
    expect(discussing?.botIds.length).toBeGreaterThan(0)

    for (const botId of discussing?.botIds ?? []) {
      await service.removeBot(table.id, botId)
    }
    const stopped = await service.getTable(table.id)
    expect(stopped?.botIds).toEqual([])
    expect(stopped?.conversation.phase).toBe('stopped')
    expect(stopped?.conversation.decision).toBeNull()
    expect(stopped?.conversation.timeline).toEqual(discussing?.conversation.timeline)

    await vi.advanceTimersByTimeAsync(LINE_DELAY_MS * 12)
    const later = await service.getTable(table.id)
    expect(later?.conversation.phase).toBe('stopped')
    expect(later?.conversation.decision).toBeNull()

    await service.addBot(table.id, discussing!.botIds[0]!)
    const resumed = await service.resumeConversation(table.id)
    expect(resumed.conversation.phase).not.toBe('stopped')
    vi.useRealTimers()
  })

  it('advances a timed table with the scheduled delays', async () => {
    vi.useFakeTimers()
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      pacing: 'timed',
    })
    const table = await service.createTable({
      prompt: 'We launch in 6 weeks with $2,000. Where do I start?',
    })
    expect(table.conversation.botsArrived).toBe(false)
    await vi.advanceTimersByTimeAsync(JOIN_DELAY_MS)
    const joining = await service.getTable(table.id)
    expect(joining?.botIds.length).toBeGreaterThan(0)
    await vi.advanceTimersByTimeAsync(JOIN_DELAY_MS * 4 + LINE_DELAY_MS * 8)
    const later = await service.getTable(table.id)
    expect(later?.conversation.botsArrived).toBe(true)
    vi.useRealTimers()
  })
})
