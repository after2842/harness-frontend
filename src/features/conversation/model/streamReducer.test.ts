import { describe, expect, it } from 'vitest'
import type { StreamEvent } from '@/services/contracts/streamEvents'
import {
  applyStreamEvent,
  createStreamTableState,
  streamMessageText,
} from './streamReducer'

function event<T extends StreamEvent['type']>(
  seq: number,
  type: T,
  payload: Omit<Extract<StreamEvent, { type: T }>, 'id' | 'seq' | 'tableId' | 'type'>,
): Extract<StreamEvent, { type: T }> {
  return {
    id: `evt_${seq}`,
    seq,
    tableId: 'table_1',
    type,
    ...payload,
  } as Extract<StreamEvent, { type: T }>
}

describe('applyStreamEvent', () => {
  it('folds interleaved bot turns and ignores duplicate or older seq', () => {
    let state = createStreamTableState('table_1')
    const events: StreamEvent[] = [
      event(1, 'turn.start', { turnId: 't1', botId: 'maya' }),
      event(2, 'turn.start', { turnId: 't2', botId: 'theo' }),
      event(3, 'message.delta', { turnId: 't1', text: 'Plan ' }),
      event(4, 'message.delta', { turnId: 't2', text: 'Wait' }),
      event(5, 'message.delta', { turnId: 't1', text: 'first.' }),
      event(5, 'message.delta', { turnId: 't1', text: 'Plan first.' }),
      event(4, 'message.delta', { turnId: 't2', text: ' again' }),
      event(6, 'message.done', { turnId: 't1', messageId: 'msg_t1' }),
      event(7, 'turn.end', { turnId: 't1', reason: 'complete' }),
    ]
    for (const item of events) {
      state = applyStreamEvent(state, item)
    }
    expect(streamMessageText(state.messages.msg_t1!)).toBe('Plan first.')
    expect(streamMessageText(state.messages.msg_t2!)).toBe('Wait')
    expect(state.lastSeq).toBe(7)
    expect(state.needsResync).toBe(false)
  })

  it('flags a gap and records a tool error and a stopped turn', () => {
    let state = createStreamTableState('table_1')
    state = applyStreamEvent(state, event(1, 'turn.start', { turnId: 't1', botId: 'sam' }))
    state = applyStreamEvent(
      state,
      event(2, 'tool.start', {
        turnId: 't1',
        callId: 'call_1',
        name: 'open',
        label: 'Opening stripe.com',
      }),
    )
    state = applyStreamEvent(
      state,
      event(4, 'tool.error', {
        callId: 'call_1',
        userMessage: 'Couldn’t open stripe.com. Answered without it.',
      }),
    )
    state = applyStreamEvent(state, event(5, 'turn.end', { turnId: 't1', reason: 'stopped' }))
    expect(state.needsResync).toBe(true)
    const tool = state.messages.msg_t1?.parts.find((part) => part.type === 'tool')
    expect(tool?.type === 'tool' ? tool.errorMessage : '').toContain('stripe.com')
    expect(state.turns.t1?.open).toBe(false)
  })

  it('renames the streamed message when message.done uses a different id', () => {
    let state = createStreamTableState('table_1')
    state = applyStreamEvent(state, event(1, 'turn.start', { turnId: 't1', botId: 'maya' }))
    state = applyStreamEvent(
      state,
      event(2, 'message.delta', { turnId: 't1', text: 'Plan first.' }),
    )
    state = applyStreamEvent(
      state,
      event(3, 'message.done', { turnId: 't1', messageId: 'server_msg_9' }),
    )
    const messages = Object.values(state.messages)
    expect(messages).toHaveLength(1)
    expect(state.messages.msg_t1).toBeUndefined()
    expect(state.messages.server_msg_9?.done).toBe(true)
    expect(streamMessageText(state.messages.server_msg_9!)).toBe('Plan first.')
    expect(state.turns.t1?.messageId).toBe('server_msg_9')
  })

  it('keeps a cut-off turn open until message.done and turn.end arrive', () => {
    let state = createStreamTableState('table_1')
    state = applyStreamEvent(state, event(1, 'turn.start', { turnId: 't1', botId: 'maya' }))
    state = applyStreamEvent(
      state,
      event(2, 'message.delta', { turnId: 't1', text: 'Plan the' }),
    )
    expect(state.turns.t1?.open).toBe(true)
    expect(state.messages.msg_t1?.done).toBe(false)
    expect(streamMessageText(state.messages.msg_t1!)).toBe('Plan the')
  })
})
