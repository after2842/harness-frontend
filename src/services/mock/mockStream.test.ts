import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from './storage'
import { createMockRoundtableService } from './mockRoundtableService'
import { createSeedSnapshot } from './seed'

describe('mock stream', () => {
  it('emits stream events and stop aborts the active stream', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      pacing: 'timed',
    })
    const table = await service.createTable({
      prompt: 'We launch in 6 weeks with $2,000. Where do I start?',
    })
    const types: string[] = []
    const stop = service.subscribeToStream(table.id, (event) => {
      types.push(event.type)
    })
    await new Promise((resolve) => setTimeout(resolve, 2500))
    await service.stopConversation(table.id)
    const count = types.length
    await new Promise((resolve) => setTimeout(resolve, 200))
    stop()
    expect(types).toContain('turn.start')
    expect(types.length).toBe(count)
  })

  it('emits reasoning, two tool calls, a tool error, and a stopped turn', { timeout: 20_000 }, async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      pacing: 'timed',
    })
    const table = await service.createTable({
      prompt: 'We launch in 6 weeks with $2,000. Where do I start?',
    })
    const events: string[] = []
    const stop = service.subscribeToStream(table.id, (event) => {
      events.push(event.type)
    })
    await expect
      .poll(() => events.filter((type) => type === 'tool.result').length, {
        timeout: 8_000,
      })
      .toBeGreaterThanOrEqual(2)
    await service.sendMessage({
      tableId: table.id,
      text: 'Can the waitlist stay Friday?',
    })
    await expect
      .poll(() => events.includes('tool.error'), { timeout: 12_000 })
      .toBe(true)
    stop()

    const stopping = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
      pacing: 'timed',
    })
    const next = await stopping.createTable({
      prompt: 'We launch in 6 weeks with $2,000. Where do I start?',
    })
    await new Promise((resolve) => setTimeout(resolve, 2200))
    const stopped = await stopping.stopConversation(next.id)
    const last = stopped.conversation.timeline.at(-1)
    expect(last?.kind).toBe('message')
    expect(last?.kind === 'message' && last.message.kind === 'bot' && last.message.stopped).toBe(
      true,
    )
  })
})
