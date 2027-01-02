import { describe, expect, it } from 'vitest'
import { followTableStream, readTableStream } from './streamTransport'
import type { StreamEvent } from '@/services/contracts/streamEvents'

function sse(event: StreamEvent): string {
  return `id: ${event.id}\ndata: ${JSON.stringify(event)}\n\n`
}

function streamFrom(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk))
      }
      controller.close()
    },
  })
}

const start: StreamEvent = {
  id: 'evt_1',
  seq: 1,
  tableId: 'table_1',
  type: 'turn.start',
  turnId: 'turn_1',
  botId: 'maya',
}

describe('table stream transport', () => {
  it('parses an event split across chunks', async () => {
    const payload = sse(start)
    const events: StreamEvent[] = []
    await readTableStream(
      { tableId: 'table_1' },
      (event) => events.push(event),
      {
        baseUrl: 'https://example.test',
        fetchImpl: async () =>
          new Response(streamFrom([payload.slice(0, 12), payload.slice(12)]), {
            status: 200,
          }),
      },
    )
    expect(events).toEqual([start])
  })

  it('reconnects with Last-Event-ID after a dropped stream', async () => {
    const seen: string[] = []
    const controller = new AbortController()
    const events: StreamEvent[] = []
    const done = followTableStream(
      { tableId: 'table_1', signal: controller.signal },
      (event) => {
        events.push(event)
        if (events.length === 2) {
          controller.abort()
        }
      },
      {
        baseUrl: 'https://example.test',
        fetchImpl: async (_url, init) => {
          const headers = new Headers(init?.headers)
          seen.push(headers.get('Last-Event-ID') ?? '')
          return new Response(streamFrom([sse(start)]), { status: 200 })
        },
      },
    )
    await done
    expect(seen[0]).toBe('')
    expect(seen[1]).toBe('evt_1')
  })

  it('reconnects with the SSE id field, not the JSON payload id', async () => {
    const seen: string[] = []
    const controller = new AbortController()
    const events: StreamEvent[] = []
    const payloadIdEvent: StreamEvent = { ...start, id: 'payload_1' }
    const frame = `id: sse_frame_9\ndata: ${JSON.stringify(payloadIdEvent)}\n\n`
    const done = followTableStream(
      { tableId: 'table_1', signal: controller.signal },
      (event) => {
        events.push(event)
        if (events.length === 2) {
          controller.abort()
        }
      },
      {
        baseUrl: 'https://example.test',
        fetchImpl: async (_url, init) => {
          const headers = new Headers(init?.headers)
          seen.push(headers.get('Last-Event-ID') ?? '')
          return new Response(streamFrom([frame]), { status: 200 })
        },
      },
    )
    await done
    expect(events[0]?.id).toBe('payload_1')
    expect(seen[0]).toBe('')
    expect(seen[1]).toBe('sse_frame_9')
  })

  it('stops when the request is aborted', async () => {
    const controller = new AbortController()
    const fetchImpl: typeof fetch = async (_url, init) => {
      init?.signal?.addEventListener('abort', () => undefined)
      controller.abort()
      throw new DOMException('Aborted', 'AbortError')
    }
    await expect(
      followTableStream(
        { tableId: 'table_1', signal: controller.signal },
        () => undefined,
        { baseUrl: 'https://example.test', fetchImpl },
      ),
    ).resolves.toBeUndefined()
  })
})
