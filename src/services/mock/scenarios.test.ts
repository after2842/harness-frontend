import { describe, expect, it } from 'vitest'
import { matchScenario, titleFromGeneralPrompt } from './scenarios'

describe('scenario matching', () => {
  it('matches whole words and ignores substrings', () => {
    expect(matchScenario('We launch in 6 weeks')).toBe('launch')
    expect(matchScenario('I am happy today')).toBe('general')
    expect(matchScenario('Help me grow my newsletter')).toBe('newsletter')
    expect(matchScenario('I need to hire someone')).toBe('hiring')
  })

  it('builds a general table title from the prompt', () => {
    expect(titleFromGeneralPrompt('Help me plan a birthday party')).toBe(
      'Plan birthday party',
    )
  })
})
