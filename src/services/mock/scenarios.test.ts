import { describe, expect, it } from 'vitest'
import {
  isFactQuestion,
  matchScenario,
  planForChoice,
  titleFromGeneralPrompt,
} from './scenarios'

describe('scenario matching', () => {
  it('matches whole words and ignores substrings', () => {
    expect(matchScenario('We launch in 6 weeks')).toBe('launch')
    expect(matchScenario('I am happy today')).toBe('general')
    expect(matchScenario('Help me grow my newsletter')).toBe('newsletter')
    expect(matchScenario('I need to hire someone')).toBe('hiring')
  })

  it('keeps goal-style prompts on the general scenario', () => {
    expect(matchScenario('Move to Lisbon')).toBe('general')
    expect(isFactQuestion('Move to Lisbon')).toBe(false)
  })

  it('treats unmatched fact questions as fact questions', () => {
    expect(isFactQuestion('What is photosynthesis?')).toBe(true)
    expect(isFactQuestion('Why does the moon look larger?')).toBe(true)
    expect(isFactQuestion('Who is Ada Lovelace?')).toBe(true)
    expect(isFactQuestion('What is the best way to move?')).toBe(false)
    expect(isFactQuestion('Why do we need a plan?')).toBe(false)
    expect(isFactQuestion('What is a good newsletter name?')).toBe(false)
  })

  it('builds a general table title from the prompt', () => {
    expect(titleFromGeneralPrompt('Help me plan a birthday party')).toBe(
      'Plan birthday party',
    )
  })

  it('returns plans only for newsletter and hiring choices', () => {
    expect(planForChoice('Newsletter swaps')?.steps).toHaveLength(3)
    expect(planForChoice('Full-time hire')?.dissentBotId).toBe('otis')
    expect(planForChoice('One-page waitlist')).toBeNull()
  })
})
