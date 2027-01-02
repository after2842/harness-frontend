import { parseStreamEvent, type StreamEvent } from '@/services/contracts/streamEvents'

/** Real stream URL is not configured yet. The mock emits the same events locally. */
export const STREAM_BASE_URL: string | null = null

export type StreamRequest = {
  tableId: string
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
  lastEventId?: string | null
}

export type StreamTransportOptions = {
  baseUrl?: string | null
  fetchImpl?: typeof fetch
}

type SseMessage = {
  id?: string
  data: string
}

export function createSseParser(onMessage: (message: SseMessage) => void) {
  let buffer = ''

  const flushBlock = (block: string) => {
    let id: string | undefined
    const data: string[] = []
    for (const rawLine of block.split(/\r?\n/)) {
      if (rawLine.startsWith('id:')) {
        id = rawLine.slice(3).trim()
      } else if (rawLine.startsWith('data:')) {
        data.push(rawLine.slice(5).trimStart())
      }
    }
    if (data.length > 0) {
      onMessage({ id, data: data.join('\n') })
    }
  }

  return {
    push(chunk: string) {
      buffer += chunk
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      for (const block of blocks) {
        flushBlock(block)
      }
    },
  }
}

export async function readTableStream(
  request: StreamRequest,
  onEvent: (event: StreamEvent) => void,
  options: StreamTransportOptions = {},
): Promise<void> {
  const baseUrl = options.baseUrl === undefined ? STREAM_BASE_URL : options.baseUrl
  if (!baseUrl) {
    throw new Error('Stream URL is not configured')
  }
  const fetchImpl = options.fetchImpl ?? fetch
  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
    'Content-Type': 'application/json',
    ...request.headers,
  }
  if (request.lastEventId) {
    headers['Last-Event-ID'] = request.lastEventId
  }

  const response = await fetchImpl(`${baseUrl}/tables/${request.tableId}/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify(request.body ?? {}),
    signal: request.signal,
  })
  if (!response.ok || !response.body) {
    throw new Error('Could not open the table stream')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const parser = createSseParser((message) => {
    try {
      const parsed = parseStreamEvent(JSON.parse(message.data) as unknown)
      if (parsed) {
        onEvent(parsed)
      }
    } catch {
      // Ignore a malformed event and keep reading the stream.
    }
  })

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      parser.push(decoder.decode(value, { stream: true }))
    }
  } finally {
    reader.releaseLock()
  }
}

export async function followTableStream(
  request: StreamRequest,
  onEvent: (event: StreamEvent) => void,
  options: StreamTransportOptions = {},
): Promise<void> {
  let lastEventId = request.lastEventId ?? null
  while (!request.signal?.aborted) {
    try {
      await readTableStream(
        { ...request, lastEventId },
        (event) => {
          lastEventId = event.id
          onEvent(event)
        },
        options,
      )
    } catch (error) {
      if (request.signal?.aborted) {
        return
      }
      if (!lastEventId) {
        throw error
      }
    }
    if (request.signal?.aborted) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}
