import { describe, expect, it } from 'vitest'
import type { MessagePart } from '@/services/types'
import {
  formatWorkedLabel,
  visibleStepLines,
  workingSteps,
  type StepLine,
} from './botWork'

function step(id: string, text: string): StepLine {
  return { id, icon: 'search', text, active: false }
}

describe('bot work labels', () => {
  it('formats worked duration and plural steps', () => {
    expect(formatWorkedLabel(8000, 2)).toBe('Worked for 8s · 2 steps')
    expect(formatWorkedLabel(8000, 1)).toBe('Worked for 8s · 1 step')
  })

  it('shows at most 3 step lines and folds older ones', () => {
    const steps = [
      step('1', 'Thinking…'),
      step('2', 'Searching the web…'),
      step('3', 'Reading stripe.com/pricing…'),
      step('4', 'Checking notes…'),
    ]
    expect(visibleStepLines(steps, false)).toEqual({
      lines: steps.slice(-3),
      moreCount: 1,
    })
  })

  it('shows only the latest step when several bots are working', () => {
    const steps = [
      step('1', 'Thinking…'),
      step('2', 'Searching the web…'),
      step('3', 'Reading stripe.com/pricing…'),
    ]
    expect(visibleStepLines(steps, true)).toEqual({
      lines: [steps[2]],
      moreCount: 0,
    })
  })

  it('builds working lines from reasoning and tool parts', () => {
    const parts: MessagePart[] = [
      { type: 'reasoning', id: 'r1', text: 'Checking notes.', done: true, durationMs: 800 },
      {
        type: 'tool',
        id: 'c1',
        callId: 'c1',
        name: 'search',
        label: 'Searching the web',
        args: 'waitlist tools',
        summary: '5 results',
        ok: true,
      },
      {
        type: 'tool',
        id: 'c2',
        callId: 'c2',
        name: 'read',
        label: 'Reading stripe.com/pricing',
        args: 'stripe.com/pricing',
      },
    ]
    expect(workingSteps(parts).map((item) => item.text)).toEqual([
      'Thought it through',
      'Searched "waitlist tools" · 5 results',
      'Reading stripe.com/pricing…',
    ])
  })
})
