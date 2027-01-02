import { z } from 'zod'

const envelopeSchema = z.object({
  id: z.string(),
  seq: z.number().int().nonnegative(),
  tableId: z.string(),
})

export const streamEventSchema = z.discriminatedUnion('type', [
  envelopeSchema.extend({
    type: z.literal('turn.start'),
    turnId: z.string(),
    botId: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('turn.end'),
    turnId: z.string(),
    reason: z.enum(['complete', 'stopped', 'error']),
  }),
  envelopeSchema.extend({
    type: z.literal('reasoning.delta'),
    turnId: z.string(),
    text: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('reasoning.done'),
    turnId: z.string(),
    durationMs: z.number().nonnegative(),
  }),
  envelopeSchema.extend({
    type: z.literal('tool.start'),
    turnId: z.string(),
    callId: z.string(),
    name: z.string(),
    label: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('tool.args.delta'),
    callId: z.string(),
    text: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('tool.result'),
    callId: z.string(),
    summary: z.string(),
    ok: z.boolean(),
  }),
  envelopeSchema.extend({
    type: z.literal('tool.error'),
    callId: z.string(),
    userMessage: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('message.delta'),
    turnId: z.string(),
    text: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('message.done'),
    turnId: z.string(),
    messageId: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('decision.open'),
    decisionId: z.string(),
    question: z.string(),
  }),
  envelopeSchema.extend({
    type: z.literal('error'),
    code: z.string(),
    retryable: z.boolean(),
  }),
])

export type StreamEvent = z.infer<typeof streamEventSchema>

export function parseStreamEvent(value: unknown): StreamEvent | null {
  const result = streamEventSchema.safeParse(value)
  return result.success ? result.data : null
}
