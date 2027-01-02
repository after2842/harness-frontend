import { createEmptyConversation } from '@/features/conversation/model/conversation'
import { withBotMessageParts } from '@/features/conversation/model/messageParts'
import type {
  Bot,
  ConversationState,
  Decision,
  Discussion,
  RoundtableSnapshot,
  Table,
} from '@/services/types'

export const SEED_BOTS: Bot[] = [
  {
    id: 'maya',
    name: 'Maya',
    role: 'Planner',
    job: 'Turns big goals into a week-by-week plan.',
    personality: 'Warm',
    look: { shape: 'circle', outlined: false },
  },
  {
    id: 'theo',
    name: 'Theo',
    role: 'Marketer',
    job: 'Finds the first customers and writes launch copy that sounds human.',
    personality: 'Direct',
    look: { shape: 'triangle', outlined: false },
  },
  {
    id: 'iris',
    name: 'Iris',
    role: 'Builder',
    job: 'Builds the launch page and keeps the scope realistic.',
    personality: 'Calm',
    look: { shape: 'arch', outlined: true },
  },
  {
    id: 'otis',
    name: 'Otis',
    role: 'Finance lead',
    job: 'Keeps spending on budget and flags surprises early.',
    personality: 'Calm',
    look: { shape: 'square', outlined: false },
  },
  {
    id: 'wren',
    name: 'Wren',
    role: 'Copywriter',
    job: 'Drafts and edits newsletters and posts.',
    personality: 'Playful',
    look: { shape: 'dome', outlined: false },
  },
  {
    id: 'leo',
    name: 'Leo',
    role: 'Engineer',
    job: 'Reviews technical plans and candidates.',
    personality: 'Direct',
    look: { shape: 'hex', outlined: true },
  },
  {
    id: 'sam',
    name: 'Sam',
    role: 'Researcher',
    job: 'Looks up facts and compares options before the table commits.',
    personality: 'Calm',
    look: { shape: 'diamond', outlined: false },
  },
]

const LAUNCH_DISCUSSION: Discussion = {
  id: 'disc_launch',
  status: 'complete',
  participantBotIds: ['theo', 'iris', 'maya'],
  lines: [
    {
      botId: 'theo',
      text: 'A waitlist tells us who’s listening before we spend more.',
    },
    { botId: 'iris', text: 'One page can be ready Friday for $400.' },
    { botId: 'maya', text: 'A full site costs about $1,600 and takes three weeks.' },
    { botId: 'theo', text: 'That’s most of the budget before we’ve learned anything.' },
    { botId: 'theo', text: 'Press cares about the story more than the page count.' },
    { botId: 'maya', text: 'A fuller site does build more trust on day one.' },
    { botId: 'iris', text: 'We can add pages after the first hundred signups.' },
    { botId: 'maya', text: 'Fair, but press will want more than one page to look at.' },
  ],
  conclusion: 'Most favor a one-page waitlist.',
  dissent: {
    botId: 'maya',
    reason: 'Press will want more than one page to look at.',
  },
}

const LAUNCH_DECISION: Decision = {
  id: 'dec_launch',
  question: 'Which launch page should we plan for?',
  status: 'open',
  options: [
    {
      id: 'opt_waitlist',
      title: 'One-page waitlist',
      detail: '$400 · ready Friday',
      reason: 'Starts collecting signups this week.',
      backerBotIds: ['theo', 'iris'],
      followUp: 'I’ll have a first draft ready by Tuesday.',
      factUpdates: { 'Launch page': 'One-page waitlist' },
      chosenShortLine: 'Mar 12 · $2,000 · One-page waitlist',
    },
    {
      id: 'opt_full_site',
      title: 'Full product site',
      detail: '$1,600 · 3 weeks',
      reason: 'Press will want more than one page to look at.',
      backerBotIds: ['maya'],
      followUp: 'I’ll block out the next three weeks around it.',
      factUpdates: { 'Launch page': 'Full product site' },
      chosenShortLine: 'Mar 12 · $2,000 · Full product site',
    },
  ],
}

function conversationWithDecision(
  botIds: string[],
  prompt: string,
  introBotId: string,
  intro: string,
  discussion: Discussion,
  decision: Decision,
  createdAt: string,
): ConversationState {
  const conversation = createEmptyConversation(botIds)
  return {
    ...conversation,
    phase: 'awaitingDecision',
    botsArrived: true,
    timeline: [
      {
        kind: 'message',
        message: {
          id: `msg_${decision.id}_prompt`,
          kind: 'user',
          text: prompt,
          createdAt,
        },
      },
      {
        kind: 'message',
        message: {
          id: `msg_${decision.id}_intro`,
          kind: 'bot',
          botId: introBotId,
          text: intro,
          parts: [{ type: 'text', id: `msg_${decision.id}_intro-text`, text: intro }],
          createdAt,
        },
      },
      { kind: 'discussion', discussionId: discussion.id },
      { kind: 'decision', decisionId: decision.id },
    ],
    discussions: { [discussion.id]: discussion },
    decision,
  }
}

function simpleConversation(
  botIds: string[],
  lastBotId: string,
  lastText: string,
  createdAt: string,
): ConversationState {
  const conversation = createEmptyConversation(botIds)
  return {
    ...conversation,
    phase: 'idle',
    botsArrived: true,
    timeline: [
      {
        kind: 'message',
        message: {
          id: `msg_${lastBotId}_last`,
          kind: 'bot',
          botId: lastBotId,
          text: lastText,
          parts: [{ type: 'text', id: `msg_${lastBotId}_last-text`, text: lastText }],
          createdAt,
        },
      },
    ],
  }
}

export function createFreshSnapshot(): RoundtableSnapshot {
  return {
    bots: SEED_BOTS.map((bot) => ({ ...bot, look: { ...bot.look } })),
    tables: [],
  }
}

function hoursAgo(now: Date, hours: number): string {
  return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString()
}

function daysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
}

export function createSeedSnapshot(now = new Date()): RoundtableSnapshot {
  const iso = now.toISOString()

  const launch: Table = {
    id: 'table_launch',
    title: 'Product launch',
    prompt: 'We launch in 6 weeks with $2,000. Where do I start?',
    botIds: ['maya', 'theo', 'iris'],
    summary: {
      shortLine: 'Mar 12 · $2,000 · Launch page open',
      facts: [
        { label: 'Launch date', value: 'March 12' },
        { label: 'Budget', value: '$2,000' },
        { label: 'Launch page', value: 'Open' },
      ],
    },
    conversation: conversationWithDecision(
      ['maya', 'theo', 'iris'],
      'We launch in 6 weeks with $2,000. Where do I start?',
      'maya',
      'Pick the launch date first. I’ll turn it into a week-by-week plan.',
      LAUNCH_DISCUSSION,
      LAUNCH_DECISION,
      iso,
    ),
    updatedAt: iso,
    lastPreview:
      'Maya: Pick the launch date first. I’ll turn it into a week-by-week plan.',
  }

  const newsletter: Table = {
    id: 'table_newsletter',
    title: 'Newsletter',
    prompt: 'Help me grow my newsletter to 1,000 readers.',
    botIds: ['wren', 'theo'],
    summary: {
      shortLine: '1,000 readers',
      facts: [
        { label: 'Goal', value: '1,000 readers' },
        { label: 'Next step', value: 'Open' },
      ],
    },
    conversation: simpleConversation(
      ['wren', 'theo'],
      'wren',
      'Issue 12 is drafted.',
      iso,
    ),
    updatedAt: hoursAgo(now, 2),
    lastPreview: 'Wren: Issue 12 is drafted',
  }

  const hiring: Table = {
    id: 'table_hiring',
    title: 'Hiring',
    prompt: 'I need to make my first hire. Who should it be?',
    botIds: ['leo', 'theo', 'maya'],
    summary: {
      shortLine: 'Start next month',
      facts: [
        { label: 'Role', value: 'Open' },
        { label: 'Start', value: 'Next month' },
      ],
    },
    conversation: simpleConversation(
      ['leo', 'theo', 'maya'],
      'leo',
      '3 candidates to review.',
      iso,
    ),
    updatedAt: daysAgo(now, 2),
    lastPreview: 'Leo: 3 candidates to review',
  }

  const budget: Table = {
    id: 'table_budget',
    title: 'Home budget',
    prompt: 'Help me keep March on track.',
    botIds: ['otis', 'iris'],
    summary: {
      shortLine: 'March',
      facts: [{ label: 'Month', value: 'March' }],
    },
    conversation: simpleConversation(
      ['otis', 'iris'],
      'otis',
      'March is on track.',
      iso,
    ),
    updatedAt: daysAgo(now, 3),
    lastPreview: 'Otis: March is on track',
  }

  return {
    bots: SEED_BOTS.map((bot) => ({ ...bot, look: { ...bot.look } })),
    tables: [launch, newsletter, hiring, budget].map((table) => ({
      ...table,
      conversation: {
        ...table.conversation,
        timeline: table.conversation.timeline.map((entry) =>
          entry.kind === 'message' && entry.message.kind === 'bot'
            ? { ...entry, message: withBotMessageParts(entry.message) }
            : entry,
        ),
      },
    })),
  }
}

export const DEFAULT_NEW_TABLE_BOT_IDS = ['maya', 'theo', 'iris']
export const NEW_BOT_DEFAULT_NAME = 'Nell'
