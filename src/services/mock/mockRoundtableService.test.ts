import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEY, UNDO_WINDOW_MS } from '@/lib/constants'
import { createLocalStorage, createMemoryStorage } from './storage'
import { createMockRoundtableService } from './mockRoundtableService'
import { createSeedSnapshot } from './seed'

describe('mock Roundtable service', () => {
  beforeEach(() => {
    localStorage.clear()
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
})
