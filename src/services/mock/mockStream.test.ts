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
})
