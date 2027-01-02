import { createId } from '@/lib/ids'
import { SAM_BOT_ID } from '@/lib/constants'
import type {
  BotId,
  Decision,
  DecisionPlan,
  Discussion,
  PendingTurn,
} from '@/services/types'

export type ScenarioId = 'launch' | 'newsletter' | 'hiring' | 'general'

export { SAM_BOT_ID }

type ScenarioOption = {
  title: string
  detail: string
  reason: string
  backerBotIds: BotId[]
  followUp: string
  plan?: DecisionPlan
  factUpdates?: Record<string, string>
  chosenShortLine?: string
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
        factUpdates: { 'Launch page': 'One-page waitlist' },
        chosenShortLine: 'Mar 12 · $2,000 · One-page waitlist',
      },
      {
        title: 'Full product site',
        detail: '$1,600 · 3 weeks',
        reason: 'Press will want more than one page to look at.',
        backerBotIds: ['maya'],
        followUp: 'I’ll block out the next three weeks around it.',
        factUpdates: { 'Launch page': 'Full product site' },
        chosenShortLine: 'Mar 12 · $2,000 · Full product site',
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
        factUpdates: { Channel: 'Newsletter swaps' },
        chosenShortLine: '1,000 readers · 1 month · Newsletter swaps',
        plan: {
          choiceLabel: 'Newsletter swaps',
          steps: [
            { when: 'Week 1', text: 'List ten newsletters your size' },
            { when: 'Week 2', text: 'Pitch a swap to three of them' },
            { when: 'Weeks 3-4', text: 'Run the swaps and count new readers' },
          ],
          leftOut: 'paid referral rewards',
          dissentBotId: 'wren',
          dissentText: 'Swaps stop bringing readers as soon as you stop pitching.',
        },
      },
      {
        title: 'Referral reward',
        detail: '$100 · set up in a day',
        reason: 'A referral reward keeps working every week.',
        backerBotIds: ['wren'],
        followUp: 'I’ll write the invite your readers will share.',
        factUpdates: { Channel: 'Referral reward' },
        chosenShortLine: '1,000 readers · 1 month · Referral reward',
        plan: {
          choiceLabel: 'Referral reward',
          steps: [
            { when: 'Week 1', text: 'Pick one reward and write the invite' },
            { when: 'Weeks 2-3', text: 'Put the invite at the end of each issue' },
            { when: 'Week 4', text: 'Count readers who came through a share' },
          ],
          leftOut: 'swaps with other newsletters',
          dissentBotId: 'sam',
          dissentText: 'You could reach the same readers without spending $100.',
        },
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
        factUpdates: { Hours: '15 hrs/week', 'Hire type': 'Part-time contractor' },
        chosenShortLine: 'Next month · 15 hrs/week · Part-time contractor',
        plan: {
          choiceLabel: 'Part-time contractor',
          steps: [
            { when: 'Week 1', text: 'Write down one project with a clear finish' },
            { when: 'Weeks 2-3', text: 'Talk to three contractors and pick one' },
            { when: 'Months 1-2', text: 'Run the trial, then decide' },
          ],
          leftOut: 'a full-time hire',
          dissentBotId: 'maya',
          dissentText: 'What they learn may leave with them after two months.',
        },
      },
      {
        title: 'Full-time hire',
        detail: '40 hrs/week · long-term',
        reason: 'Builds knowledge that stays.',
        backerBotIds: ['maya'],
        followUp: 'I’ll draft the job description.',
        factUpdates: { Hours: '40 hrs/week', 'Hire type': 'Full-time hire' },
        chosenShortLine: 'Next month · 40 hrs/week · Full-time hire',
        plan: {
          choiceLabel: 'Full-time hire',
          steps: [
            { when: 'Week 1', text: 'Write the job description and set a budget' },
            { when: 'Weeks 2-4', text: 'Interview candidates with one real task' },
            { when: 'Month 2', text: 'Make an offer and plan their first month' },
          ],
          leftOut: 'a contractor trial',
          dissentBotId: 'otis',
          dissentText: 'That salary is due every month, even in a slow one.',
        },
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
        factUpdates: { Approach: 'Try a small version' },
        chosenShortLine: 'Check-in Friday · Try a small version',
      },
      {
        title: 'Research first',
        detail: 'this week · 1 day',
        reason: 'A little research first avoids wasted effort.',
        backerBotIds: ['sam'],
        followUp: 'I’ll put together a short comparison.',
        factUpdates: { Approach: 'Research first' },
        chosenShortLine: 'Check-in Friday · Research first',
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

const FACT_PREFIXES = [
  'why is',
  'why are',
  'why do',
  'why does',
  'what is',
  "what's",
  'what are',
  'how does',
  'how do',
  'who is',
]

const FACT_BLOCKED_WORDS = new Set([
  'should',
  'best',
  'better',
  'or',
  'i',
  'we',
  'my',
  'our',
])

export const FACT_REPLY =
  "This preview only has sample answers, so I can't answer that one. Want to try a decision instead?"

export const FACT_CHIPS = ['Grow my newsletter', 'Make my first hire'] as const

function normalizePrompt(prompt: string): string {
  return prompt.trim().toLowerCase().replace(/[’‘]/g, "'")
}

export function isFactQuestion(prompt: string): boolean {
  if (matchScenario(prompt) !== 'general') {
    return false
  }
  const normalized = normalizePrompt(prompt)
  const startsWithFact = FACT_PREFIXES.some((prefix) => {
    if (!normalized.startsWith(prefix)) {
      return false
    }
    const next = normalized[prefix.length]
    return next === undefined || !/[a-z0-9']/.test(next)
  })
  if (!startsWithFact) {
    return false
  }
  return !tokenize(prompt).some((token) => FACT_BLOCKED_WORDS.has(token))
}

export function openingTurnsForScenario(
  scenario: Scenario,
  seatedBotIds: BotId[] = [],
): PendingTurn[] {
  const seated = new Set(seatedBotIds)
  const joinTurns = scenario.botIds
    .filter((botId) => !seated.has(botId))
    .map((botId) => ({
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
      followUp: option.followUp,
      plan: option.plan ? structuredClone(option.plan) : undefined,
      factUpdates: option.factUpdates,
      chosenShortLine: option.chosenShortLine,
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

export function metadataForOptionTitle(optionTitle: string): {
  followUp: string
  plan?: DecisionPlan
  factUpdates?: Record<string, string>
  chosenShortLine?: string
} | null {
  for (const scenario of Object.values(SCENARIOS)) {
    const option = scenario.options.find((item) => item.title === optionTitle)
    if (option) {
      return {
        followUp: option.followUp,
        plan: option.plan ? structuredClone(option.plan) : undefined,
        factUpdates: option.factUpdates,
        chosenShortLine: option.chosenShortLine,
      }
    }
  }
  return null
}

export function planForChoice(optionTitle: string): DecisionPlan | null {
  return metadataForOptionTitle(optionTitle)?.plan ?? null
}

export const CUSTOM_FOLLOW_UP = 'Got it. I’ll turn that into a first step.'
