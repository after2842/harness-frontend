import { createId } from '@/lib/ids'
import type { BotId, Decision, Discussion, PendingTurn } from '@/services/types'

export type ScenarioId = 'launch' | 'newsletter' | 'hiring' | 'general'

type ScenarioOption = {
  title: string
  detail: string
  reason: string
  backerBotIds: BotId[]
  followUp: string
}

export type Scenario = {
  id: ScenarioId
  title: string
  botIds: BotId[]
  openingBotId: BotId
  opening: string
  discussion: Array<{ botId: BotId; text: string }>
  conclusion: string
  dissent: { botId: BotId; reason: string }
  question: string
  options: [ScenarioOption, ScenarioOption]
  summary: { shortLine: string; facts: Array<{ label: string; value: string }> }
}

const KEYWORDS: Record<Exclude<ScenarioId, 'general'>, string[]> = {
  launch: ['launch', 'product', 'startup', 'app', 'side project'],
  newsletter: ['newsletter', 'audience', 'readers', 'subscribers', 'grow'],
  hiring: ['hire', 'hiring', 'recruit', 'candidate', 'team member'],
}

const FILLER_START = ['help me', 'i want to', 'i need to', 'can you']
const FILLER_END = new Set(['a', 'an', 'the', 'to', 'for', 'my', 'and', 'of'])

function tokenize(prompt: string): string[] {
  return prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

function keywordHits(tokens: string[], keyword: string): number {
  const parts = keyword.split(' ')
  if (parts.length > 1) {
    const haystack = tokens.join(' ')
    return haystack.includes(keyword) ? 1 : 0
  }
  return tokens.filter((token) => {
    if (token === keyword) {
      return true
    }
    if (token === `${keyword}s` || token === `${keyword}es` || token === `${keyword}ing`) {
      return true
    }
    if (keyword.endsWith('e') && token === `${keyword.slice(0, -1)}ing`) {
      return true
    }
    return false
  }).length
}

export function matchScenario(prompt: string): ScenarioId {
  const tokens = tokenize(prompt)
  let best: ScenarioId = 'general'
  let bestScore = 0
  for (const id of ['launch', 'newsletter', 'hiring'] as const) {
    const score = KEYWORDS[id].reduce(
      (sum, keyword) => sum + keywordHits(tokens, keyword),
      0,
    )
    if (score > bestScore) {
      best = id
      bestScore = score
    }
  }
  return best
}

export function titleFromGeneralPrompt(prompt: string): string {
  let text = prompt.trim()
  const lower = text.toLowerCase()
  for (const filler of FILLER_START) {
    if (lower.startsWith(filler)) {
      text = text.slice(filler.length).trim()
      break
    }
  }
  const words = text
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !FILLER_END.has(word.toLowerCase()))
    .slice(0, 4)
  if (words.length === 0) {
    return 'New table'
  }
  const joined = words.join(' ')
  return joined.charAt(0).toUpperCase() + joined.slice(1).toLowerCase()
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  launch: {
    id: 'launch',
    title: 'Product launch',
    botIds: ['maya', 'theo', 'iris'],
    openingBotId: 'maya',
    opening: 'Pick the launch date first. I’ll turn it into a week-by-week plan.',
    discussion: [
      { botId: 'theo', text: 'A waitlist tells us who’s listening before we spend more.' },
      { botId: 'iris', text: 'One page can be ready Friday for $400.' },
      { botId: 'maya', text: 'A full site costs about $1,600 and takes three weeks.' },
      { botId: 'theo', text: 'That’s most of the budget before we’ve learned anything.' },
      { botId: 'maya', text: 'Fair, but press will want more than one page to look at.' },
    ],
    conclusion: 'Most favor a one-page waitlist.',
    dissent: {
      botId: 'maya',
      reason: 'Press will want more than one page to look at.',
    },
    question: 'Which launch page should we plan for?',
    options: [
      {
        title: 'One-page waitlist',
        detail: '$400 · ready Friday',
        reason: 'Starts collecting signups this week.',
        backerBotIds: ['theo', 'iris'],
        followUp: 'I’ll have a first draft ready by Tuesday.',
      },
      {
        title: 'Full product site',
        detail: '$1,600 · 3 weeks',
        reason: 'Press will want more than one page to look at.',
        backerBotIds: ['maya'],
        followUp: 'I’ll block out the next three weeks around it.',
      },
    ],
    summary: {
      shortLine: 'Mar 12 · $2,000 · Launch page open',
      facts: [
        { label: 'Launch date', value: 'March 12' },
        { label: 'Budget', value: '$2,000' },
        { label: 'Launch page', value: 'Open' },
      ],
    },
  },
  newsletter: {
    id: 'newsletter',
    title: 'Newsletter growth',
    botIds: ['wren', 'maya', 'sam'],
    openingBotId: 'maya',
    opening: 'Let’s pick one growth channel and commit to it for a month.',
    discussion: [
      { botId: 'wren', text: 'A referral reward gives readers a reason to share.' },
      { botId: 'sam', text: 'Swaps with similar newsletters reach people who already read.' },
      { botId: 'wren', text: 'Short posts from each issue can pull in new readers.' },
      { botId: 'maya', text: 'One channel is easier to measure than three.' },
      { botId: 'sam', text: 'Swaps cost nothing but time.' },
    ],
    conclusion: 'Most favor newsletter swaps.',
    dissent: {
      botId: 'wren',
      reason: 'A referral reward keeps working every week.',
    },
    question: 'How should we grow this month?',
    options: [
      {
        title: 'Newsletter swaps',
        detail: 'free · 2 hours a week',
        reason: 'Reaches people who already read newsletters.',
        backerBotIds: ['maya', 'sam'],
        followUp: 'I’ll draft a short pitch for three newsletters.',
      },
      {
        title: 'Referral reward',
        detail: '$100 · set up in a day',
        reason: 'A referral reward keeps working every week.',
        backerBotIds: ['wren'],
        followUp: 'I’ll write the invite your readers will share.',
      },
    ],
    summary: {
      shortLine: '1,000 readers · 1 month',
      facts: [
        { label: 'Goal', value: '1,000 readers' },
        { label: 'Timeframe', value: '1 month' },
        { label: 'Channel', value: 'Open' },
      ],
    },
  },
  hiring: {
    id: 'hiring',
    title: 'First hire',
    botIds: ['leo', 'maya', 'otis'],
    openingBotId: 'maya',
    opening: 'Let’s figure out what kind of help fits your workload.',
    discussion: [
      { botId: 'leo', text: 'A contractor lets you test the role before committing.' },
      { botId: 'otis', text: 'A full-time hire is a fixed cost every month.' },
      { botId: 'maya', text: 'Someone full-time will own the work end to end.' },
      { botId: 'otis', text: 'Start with 15 hours a week.' },
      { botId: 'leo', text: 'Give them one real project in the first two weeks.' },
    ],
    conclusion: 'Most favor starting with a contractor.',
    dissent: {
      botId: 'maya',
      reason: 'A full-time hire builds knowledge that stays.',
    },
    question: 'How should we make the first hire?',
    options: [
      {
        title: 'Part-time contractor',
        detail: '15 hrs/week · 2-month trial',
        reason: 'Tests the role before you commit.',
        backerBotIds: ['leo', 'otis'],
        followUp: 'I’ll outline the first project for them.',
      },
      {
        title: 'Full-time hire',
        detail: '40 hrs/week · long-term',
        reason: 'Builds knowledge that stays.',
        backerBotIds: ['maya'],
        followUp: 'I’ll draft the job description.',
      },
    ],
    summary: {
      shortLine: 'Next month · Hire type open',
      facts: [
        { label: 'Start date', value: 'Next month' },
        { label: 'Hours', value: 'Open' },
        { label: 'Hire type', value: 'Open' },
      ],
    },
  },
  general: {
    id: 'general',
    title: 'New table',
    botIds: ['maya', 'theo', 'sam'],
    openingBotId: 'maya',
    opening: 'Good one. Let’s work out the first step together.',
    discussion: [
      { botId: 'sam', text: 'I’d gather a few options before we commit.' },
      { botId: 'theo', text: 'Trying the smallest version today will teach us more.' },
      { botId: 'maya', text: 'We can start small and adjust on Friday.' },
      { botId: 'sam', text: 'A day of research could save us a wrong turn.' },
      { botId: 'theo', text: 'Then keep the first try under an hour.' },
    ],
    conclusion: 'Most favor a small first try.',
    dissent: {
      botId: 'sam',
      reason: 'A little research first avoids wasted effort.',
    },
    question: 'How do you want to start?',
    options: [
      {
        title: 'Try a small version',
        detail: 'today · 1 hour',
        reason: 'You learn from a real result today.',
        backerBotIds: ['maya', 'theo'],
        followUp: 'I’ll break that into three steps for today.',
      },
      {
        title: 'Research first',
        detail: 'this week · 1 day',
        reason: 'A little research first avoids wasted effort.',
        backerBotIds: ['sam'],
        followUp: 'I’ll put together a short comparison.',
      },
    ],
    summary: {
      shortLine: 'Check-in Friday',
      facts: [
        { label: 'Check-in', value: 'Friday' },
        { label: 'Approach', value: 'Open' },
      ],
    },
  },
}

export function scenarioForPrompt(prompt: string): Scenario {
  const id = matchScenario(prompt)
  const scenario = SCENARIOS[id]
  if (id === 'general') {
    return { ...scenario, title: titleFromGeneralPrompt(prompt) }
  }
  return scenario
}

export function openingTurnsForScenario(scenario: Scenario): PendingTurn[] {
  const joinTurns = scenario.botIds.map((botId) => ({
    kind: 'join' as const,
    botId,
  }))
  const opening: PendingTurn = {
    kind: 'botMessage',
    botId: scenario.openingBotId,
    text: scenario.opening,
  }

  if (scenario.botIds.length < 2) {
    return [...joinTurns, opening]
  }

  const discussionId = createId('disc')
  const discussion: Discussion = {
    id: discussionId,
    status: 'live',
    participantBotIds: scenario.botIds,
    lines: [],
  }
  const decision: Decision = {
    id: createId('dec'),
    question: scenario.question,
    status: 'open',
    options: scenario.options.map((option) => ({
      id: createId('opt'),
      title: option.title,
      detail: option.detail,
      reason: option.reason,
      backerBotIds: option.backerBotIds,
    })),
  }
  return [
    ...joinTurns,
    opening,
    { kind: 'startDiscussion', discussion },
    ...scenario.discussion.map((line) => ({
      kind: 'discussionLine' as const,
      discussionId,
      line,
    })),
    {
      kind: 'endDiscussion',
      discussionId,
      conclusion: scenario.conclusion,
      dissent: scenario.dissent,
    },
    { kind: 'openDecision', decision },
  ]
}

export const CUSTOM_FOLLOW_UP = 'Got it. I’ll turn that into a first step.'
