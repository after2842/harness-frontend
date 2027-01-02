import { describe, expect, it } from 'vitest'
import type { StreamEvent } from '@/services/contracts/streamEvents'
import type { RoundtableService } from '@/services/roundtableService'
import type { Table } from '@/services/types'
import { createFrameScheduler } from '@/features/conversation/model/frameScheduler'
import { createRoundtableStore } from './store'

function createFakeService() {
  const streamListeners = new Set<(event: StreamEvent) => void>()
  const table = {
    id: 'table_1',
    title: 'Launch',
    botIds: ['maya'],
    updatedAt: '2027-01-02T00:00:00.000Z',
    conversation: {
      phase: 'stopped',
      botsArrived: true,
      seatedBotIds: ['maya'],
      askOnlyBotId: null,
      timeline: [],
      discussions: {},
      decision: null,
      pendingTurns: [],
      pausedTurns: [],
      stoppedDiscussionId: null,
    },
  } as unknown as Table

  const service = {
    subscribeToTable() {
      return () => undefined
    },
    subscribeToStream(_tableId: string, listener: (event: StreamEvent) => void) {
      streamListeners.add(listener)
      return () => {
        streamListeners.delete(listener)
      }
    },
    async stopConversation() {
      return table
    },
    async listTables() {
      return []
    },
    async listBots() {
      return []
    },
  } as unknown as RoundtableService

  return {
    service,
    emit(event: StreamEvent) {
      for (const listener of streamListeners) {
        listener(event)
      }
    },
  }
}

describe('stream subscription flush', () => {
  it('writes queued stream events when the table unmounts before the frame', () => {
    const frames: Array<() => void> = []
    const { service, emit } = createFakeService()
    const store = createRoundtableStore(service, {
      createScheduler: () =>
        createFrameScheduler((callback) => {
          frames.push(callback)
          return frames.length
        }),
    })
    const stop = store.getState().subscribeToTable('table_1', () => undefined)
    emit({
      id: 'evt_1',
      seq: 1,
      tableId: 'table_1',
      type: 'turn.start',
      turnId: 't1',
      botId: 'maya',
    })
    emit({
      id: 'evt_2',
      seq: 2,
      tableId: 'table_1',
      type: 'message.delta',
      turnId: 't1',
      text: 'Plan first.',
    })
    expect(store.getState().streamTables.table_1).toBeUndefined()
    stop()
    expect(frames).toHaveLength(1)
    const message = store.getState().streamTables.table_1?.messages.msg_t1
    expect(message?.parts.some((part) => part.type === 'text' && part.text === 'Plan first.')).toBe(
      true,
    )
  })

  it('writes queued stream events when Stop runs before the frame', async () => {
    const frames: Array<() => void> = []
    const { service, emit } = createFakeService()
    const store = createRoundtableStore(service, {
      createScheduler: () =>
        createFrameScheduler((callback) => {
          frames.push(callback)
          return frames.length
        }),
    })
    store.getState().subscribeToTable('table_1', () => undefined)
    emit({
      id: 'evt_1',
      seq: 1,
      tableId: 'table_1',
      type: 'turn.start',
      turnId: 't1',
      botId: 'maya',
    })
    emit({
      id: 'evt_2',
      seq: 2,
      tableId: 'table_1',
      type: 'message.delta',
      turnId: 't1',
      text: 'Plan first.',
    })
    expect(store.getState().streamTables.table_1).toBeUndefined()
    await store.getState().stopConversation('table_1')
    const message = store.getState().streamTables.table_1?.messages.msg_t1
    expect(message?.parts.some((part) => part.type === 'text' && part.text === 'Plan first.')).toBe(
      true,
    )
  })
})
