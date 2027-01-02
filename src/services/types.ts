export type BotId = string
export type TableId = string
export type MessageId = string
export type DiscussionId = string
export type DecisionId = string
export type OptionId = string

export type Personality = 'Warm' | 'Direct' | 'Calm' | 'Playful'

export type BotShape =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'arch'
  | 'pill'
  | 'diamond'
  | 'hex'
  | 'dome'
  | 'capsule'
  | 'flower'

export type BotLook = {
  shape: BotShape
  outlined: boolean
}

export type Bot = {
  id: BotId
  name: string
  role: string
  job: string
  personality: Personality
  look: BotLook
}

export type BotDraft = {
  name: string
  job: string
  personality: Personality
  look: BotLook
  role?: string
}

export type OnTheTableFact = {
  label: string
  value: string
}

export type OnTheTableSummary = {
  shortLine: string
  facts: OnTheTableFact[]
}

export type UserMessage = {
  id: MessageId
  kind: 'user'
  text: string
  addressedBotId?: BotId
  createdAt: string
}

export type TextPart = {
  type: 'text'
  id: string
  text: string
}

export type ReasoningPart = {
  type: 'reasoning'
  id: string
  text: string
  durationMs?: number
  done: boolean
}

export type ToolCallPart = {
  type: 'tool'
  id: string
  callId: string
  name: string
  label: string
  args: string
  summary?: string
  ok?: boolean
  errorMessage?: string
}

export type MessagePart = TextPart | ReasoningPart | ToolCallPart

export type BotMessage = {
  id: MessageId
  kind: 'bot'
  botId: BotId
  text: string
  parts: MessagePart[]
  createdAt: string
  stopped?: boolean
  workDurationMs?: number
}

export type SystemMessage = {
  id: MessageId
  kind: 'system'
  text: string
  createdAt: string
}

export type Message = UserMessage | BotMessage | SystemMessage

export type DiscussionLine = {
  botId: BotId
  text: string
}

export type Discussion = {
  id: DiscussionId
  status: 'live' | 'complete'
  participantBotIds: BotId[]
  lines: DiscussionLine[]
  conclusion?: string
  dissent?: {
    botId: BotId
    reason: string
  }
}

export type DecisionPlanStep = {
  when: string
  text: string
}

export type DecisionPlan = {
  choiceLabel: string
  steps: DecisionPlanStep[]
  leftOut: string
  dissentBotId: BotId
  dissentText: string
}

export type DecisionOption = {
  id: OptionId
  title: string
  detail: string
  reason: string
  backerBotIds: BotId[]
  followUp?: string
  plan?: DecisionPlan
  factUpdates?: Record<string, string>
  chosenShortLine?: string
}

export type DecisionChoice =
  { kind: 'option'; optionId: OptionId } | { kind: 'custom'; text: string }

export type DecisionStatus = 'open' | 'pending' | 'resolved'

export type Decision = {
  id: DecisionId
  question: string
  options: DecisionOption[]
  status: DecisionStatus
  choice?: DecisionChoice
  undoExpiresAt?: number
  plan?: DecisionPlan | null
}

export type ConversationPhase =
  'joining' | 'discussing' | 'awaitingDecision' | 'undoWindow' | 'idle' | 'stopped'

export type TimelineEntry =
  | { kind: 'message'; message: Message }
  | { kind: 'discussion'; discussionId: DiscussionId }
  | { kind: 'decision'; decisionId: DecisionId }

export type PendingTurn =
  | { kind: 'join'; botId: BotId }
  | { kind: 'botMessage'; botId: BotId; text: string }
  | { kind: 'startDiscussion'; discussion: Discussion }
  | { kind: 'discussionLine'; discussionId: DiscussionId; line: DiscussionLine }
  | {
      kind: 'endDiscussion'
      discussionId: DiscussionId
      conclusion: string
      dissent?: Discussion['dissent']
    }
  | { kind: 'openDecision'; decision: Decision }
  | { kind: 'reply'; botId: BotId; text: string }

export type ConversationState = {
  phase: ConversationPhase
  botsArrived: boolean
  seatedBotIds: BotId[]
  askOnlyBotId: BotId | null
  timeline: TimelineEntry[]
  discussions: Record<DiscussionId, Discussion>
  decision: Decision | null
  pendingTurns: PendingTurn[]
  pausedTurns: PendingTurn[]
  suggestions?: string[]
  stoppedDiscussionId?: DiscussionId | null
  plan?: DecisionPlan | null
}

export type Table = {
  id: TableId
  title: string
  prompt: string
  botIds: BotId[]
  summary: OnTheTableSummary
  conversation: ConversationState
  updatedAt: string
  lastPreview: string
  titleEdited?: boolean
}

export type TableListItem = {
  id: TableId
  title: string
  botIds: BotId[]
  lastPreview: string
  updatedAt: string
  waitingDecisionQuestion: string | null
}

export type RoundtableSnapshot = {
  bots: Bot[]
  tables: Table[]
}

export type CreateTableInput = {
  prompt: string
}

export type SendMessageInput = {
  tableId: TableId
  text: string
}

export type AskOnlyBotInput = {
  tableId: TableId
  botId: BotId | null
}
