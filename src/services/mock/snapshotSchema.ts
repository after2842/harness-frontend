import { z } from 'zod'
import type {
  BotShape,
  ConversationState,
  Decision,
  PendingTurn,
  RoundtableSnapshot,
} from '@/services/types'
import { metadataForOptionTitle } from './scenarios'
import { withBotMessageParts } from '@/features/conversation/model/messageParts'

const personalitySchema = z.enum(['Warm', 'Direct', 'Calm', 'Playful'])
const SHAPE_ALIASES: Record<string, BotShape> = {
  tri: 'triangle',
  sq: 'square',
}
const shapeSchema = z
  .string()
  .transform((value) => SHAPE_ALIASES[value] ?? value)
  .pipe(
    z.enum([
      'circle',
      'triangle',
      'square',
      'arch',
      'pill',
      'diamond',
      'hex',
      'dome',
      'capsule',
      'flower',
    ]),
  )

const lookSchema = z.object({
  shape: shapeSchema,
  outlined: z.boolean(),
})

const botSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  job: z.string(),
  personality: personalitySchema,
  look: lookSchema,
})

const messageSchema = z.discriminatedUnion('kind', [
  z.object({
    id: z.string(),
    kind: z.literal('user'),
    text: z.string(),
    addressedBotId: z.string().optional(),
    createdAt: z.string(),
  }),
  z.object({
    id: z.string(),
    kind: z.literal('bot'),
    botId: z.string(),
    text: z.string(),
    createdAt: z.string(),
    parts: z
      .array(
        z.discriminatedUnion('type', [
          z.object({ type: z.literal('text'), id: z.string(), text: z.string() }),
          z.object({
            type: z.literal('reasoning'),
            id: z.string(),
            text: z.string(),
            durationMs: z.number().optional(),
            done: z.boolean(),
          }),
          z.object({
            type: z.literal('tool'),
            id: z.string(),
            callId: z.string(),
            name: z.string(),
            label: z.string(),
            args: z.string(),
            summary: z.string().optional(),
            ok: z.boolean().optional(),
            errorMessage: z.string().optional(),
          }),
        ]),
      )
      .optional(),
    stopped: z.boolean().optional(),
    workDurationMs: z.number().optional(),
  }),
  z.object({
    id: z.string(),
    kind: z.literal('system'),
    text: z.string(),
    createdAt: z.string(),
  }),
])

const discussionSchema = z.object({
  id: z.string(),
  status: z.enum(['live', 'complete']),
  participantBotIds: z.array(z.string()),
  lines: z.array(z.object({ botId: z.string(), text: z.string() })),
  conclusion: z.string().optional(),
  dissent: z
    .object({
      botId: z.string(),
      reason: z.string(),
    })
    .optional(),
})

const decisionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      detail: z.string(),
      reason: z.string(),
      backerBotIds: z.array(z.string()),
      followUp: z.string().optional(),
      plan: z
        .object({
          choiceLabel: z.string(),
          steps: z.array(z.object({ when: z.string(), text: z.string() })),
          leftOut: z.string(),
          dissentBotId: z.string(),
          dissentText: z.string(),
        })
        .optional(),
      factUpdates: z.record(z.string(), z.string()).optional(),
      chosenShortLine: z.string().optional(),
    }),
  ),
  status: z.enum(['open', 'pending', 'resolved']),
  choice: z
    .union([
      z.object({ kind: z.literal('option'), optionId: z.string() }),
      z.object({ kind: z.literal('custom'), text: z.string() }),
    ])
    .optional(),
  undoExpiresAt: z.number().optional(),
  plan: z
    .object({
      choiceLabel: z.string(),
      steps: z.array(z.object({ when: z.string(), text: z.string() })),
      leftOut: z.string(),
      dissentBotId: z.string(),
      dissentText: z.string(),
    })
    .nullable()
    .optional(),
})

const pendingTurnSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('join'), botId: z.string() }),
  z.object({ kind: z.literal('botMessage'), botId: z.string(), text: z.string() }),
  z.object({ kind: z.literal('startDiscussion'), discussion: discussionSchema }),
  z.object({
    kind: z.literal('discussionLine'),
    discussionId: z.string(),
    line: z.object({ botId: z.string(), text: z.string() }),
  }),
  z.object({
    kind: z.literal('endDiscussion'),
    discussionId: z.string(),
    conclusion: z.string(),
    dissent: z.object({ botId: z.string(), reason: z.string() }).optional(),
  }),
  z.object({ kind: z.literal('openDecision'), decision: decisionSchema }),
  z.object({ kind: z.literal('reply'), botId: z.string(), text: z.string() }),
])

const conversationSchema = z.object({
  phase: z.enum([
    'joining',
    'discussing',
    'awaitingDecision',
    'undoWindow',
    'idle',
    'stopped',
  ]),
  botsArrived: z.boolean(),
  seatedBotIds: z.array(z.string()),
  askOnlyBotId: z.string().nullable(),
  timeline: z.array(
    z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('message'), message: messageSchema }),
      z.object({ kind: z.literal('discussion'), discussionId: z.string() }),
      z.object({ kind: z.literal('decision'), decisionId: z.string() }),
    ]),
  ),
  discussions: z.record(z.string(), discussionSchema),
  decision: decisionSchema.nullable(),
  pendingTurns: z.array(pendingTurnSchema),
  pausedTurns: z.array(pendingTurnSchema),
  suggestions: z.array(z.string()).optional(),
  stoppedDiscussionId: z.string().nullable().optional(),
  plan: z
    .object({
      choiceLabel: z.string(),
      steps: z.array(z.object({ when: z.string(), text: z.string() })),
      leftOut: z.string(),
      dissentBotId: z.string(),
      dissentText: z.string(),
    })
    .nullable()
    .optional(),
})

const storedTableSchema = z.object({
  id: z.string(),
  title: z.string(),
  prompt: z.string(),
  botIds: z.array(z.string()),
  summary: z.object({
    shortLine: z.string(),
    facts: z.array(z.object({ label: z.string(), value: z.string() })),
  }),
  conversation: conversationSchema,
  updatedAt: z.string(),
  lastPreview: z.string(),
  awaitingScenario: z.boolean().optional(),
  titleEdited: z.boolean().optional(),
})

const storedSnapshotSchema = z.object({
  bots: z.array(botSchema),
  tables: z.array(storedTableSchema),
})

const tableSchema = storedTableSchema.omit({ awaitingScenario: true })

export const snapshotSchema = z.object({
  bots: z.array(botSchema),
  tables: z.array(tableSchema),
})

function migrateOption(
  option: Decision['options'][number],
): Decision['options'][number] {
  const metadata = metadataForOptionTitle(option.title)
  if (!metadata) {
    return option
  }
  return {
    ...option,
    followUp: option.followUp ?? metadata.followUp,
    ...(option.plan || metadata.plan
      ? { plan: option.plan ?? metadata.plan }
      : {}),
    ...(option.factUpdates || metadata.factUpdates
      ? { factUpdates: option.factUpdates ?? metadata.factUpdates }
      : {}),
    ...(option.chosenShortLine || metadata.chosenShortLine
      ? { chosenShortLine: option.chosenShortLine ?? metadata.chosenShortLine }
      : {}),
  }
}

function migrateDecision(decision: Decision): Decision {
  return {
    ...decision,
    options: decision.options.map(migrateOption),
  }
}

function migrateTurn(turn: PendingTurn): PendingTurn {
  if (turn.kind !== 'openDecision') {
    return turn
  }
  return { ...turn, decision: migrateDecision(turn.decision) }
}

function migrateTable(
  table: z.infer<typeof storedTableSchema>,
): RoundtableSnapshot['tables'][number] {
  const { awaitingScenario, ...rest } = table
  let conversation = rest.conversation
  if (awaitingScenario && conversation.suggestions === undefined) {
    conversation = {
      ...conversation,
      suggestions: conversation.botsArrived
        ? ['Grow my newsletter', 'Make my first hire']
        : [],
    }
  }
  const timeline = conversation.timeline.map((entry) =>
    entry.kind === 'message' && entry.message.kind === 'bot'
      ? { ...entry, message: withBotMessageParts(entry.message) }
      : entry,
  ) as ConversationState['timeline']
  conversation = {
    ...conversation,
    timeline,
    decision: conversation.decision
      ? migrateDecision(conversation.decision)
      : null,
    pendingTurns: conversation.pendingTurns.map(migrateTurn),
    pausedTurns: conversation.pausedTurns.map(migrateTurn),
  }
  if (
    conversation.plan &&
    conversation.decision &&
    conversation.decision.plan == null
  ) {
    conversation = {
      ...conversation,
      decision: { ...conversation.decision, plan: conversation.plan },
    }
  }
  return { ...rest, conversation: conversation as ConversationState }
}

export function migrateSnapshot(
  snapshot: z.infer<typeof storedSnapshotSchema>,
): RoundtableSnapshot {
  return {
    bots: snapshot.bots,
    tables: snapshot.tables.map((table) => migrateTable(table)),
  }
}

export function parseSnapshot(value: unknown): RoundtableSnapshot | null {
  const result = storedSnapshotSchema.safeParse(value)
  if (!result.success) {
    return null
  }
  return migrateSnapshot(result.data)
}
