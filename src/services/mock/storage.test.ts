import { describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '@/lib/constants'
import { createEmptyConversation } from '@/features/conversation/model/conversation'
import { parseSnapshot } from './snapshotSchema'
import { createLocalStorage } from './storage'
import { createSeedSnapshot } from './seed'

describe('snapshot storage', () => {
  it('falls back to a fresh start when saved data is corrupt', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(createLocalStorage().read()).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bots: 'nope' }))
    expect(createLocalStorage().read()).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('loads previously stored snapshots that use the original shapes', () => {
    const conversation = createEmptyConversation(['maya'])
    const snapshot = {
      bots: [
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
          job: 'Finds the first customers.',
          personality: 'Direct',
          look: { shape: 'tri', outlined: false },
        },
      ],
      tables: [
        {
          id: 'table_old',
          title: 'Old table',
          prompt: 'Hello',
          botIds: ['maya'],
          summary: { shortLine: 'Open', facts: [] },
          conversation,
          updatedAt: '2026-03-12T12:00:00.000Z',
          lastPreview: 'Hello',
        },
      ],
    }

    const parsed = parseSnapshot(snapshot)
    expect(parsed?.bots[1]?.look.shape).toBe('triangle')
    expect(parsed?.tables).toHaveLength(1)
  })

  it('loads the current seed snapshot', () => {
    const snapshot = createSeedSnapshot()
    expect(parseSnapshot(snapshot)).toEqual(snapshot)
  })

  it('loads a saved table that has no plan or fact-question fields', () => {
    const snapshot = createSeedSnapshot()
    const parsed = parseSnapshot(JSON.parse(JSON.stringify(snapshot)))
    expect(parsed?.tables[0]?.conversation.plan).toBeUndefined()
    expect(parsed?.tables[0]?.conversation.suggestions).toBeUndefined()
    expect(parsed?.tables).toHaveLength(snapshot.tables.length)
  })

  it('backfills plan metadata on older open newsletter decisions', () => {
    const snapshot = createSeedSnapshot()
    const newsletter = snapshot.tables[1]
    if (!newsletter) {
      throw new Error('Seed newsletter table missing')
    }
    newsletter.conversation = {
      ...newsletter.conversation,
      phase: 'awaitingDecision',
      decision: {
        id: 'dec_old_newsletter',
        question: 'How should we grow this month?',
        status: 'open',
        options: [
          {
            id: 'opt_swaps',
            title: 'Newsletter swaps',
            detail: 'free · 2 hours a week',
            reason: 'Reaches people who already read newsletters.',
            backerBotIds: ['maya', 'sam'],
          },
        ],
      },
    }
    const parsed = parseSnapshot(JSON.parse(JSON.stringify(snapshot)))
    expect(parsed?.tables[1]?.conversation.decision?.options[0]?.plan?.choiceLabel).toBe(
      'Newsletter swaps',
    )
    expect(parsed?.tables[1]?.conversation.decision?.options[0]?.followUp).toBe(
      'I’ll draft a short pitch for three newsletters.',
    )
  })
})
