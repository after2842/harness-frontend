import { describe, expect, it } from 'vitest'
import { UNDO_WINDOW_MS } from '@/lib/constants'
import {
  isUndoWindowOpen,
  resolveDecision,
  startUndoWindow,
  undoDecisionChoice,
} from './decision'
import type { Decision } from '@/services/types'

const decision: Decision = {
  id: 'dec_1',
  question: 'Which launch page should we plan for?',
  status: 'open',
  options: [],
}

describe('decision undo window', () => {
  it('keeps a choice pending for five seconds, then resolves it', () => {
    const pending = startUndoWindow(decision, { kind: 'option', optionId: 'opt_1' }, 0)
    expect(isUndoWindowOpen(pending, UNDO_WINDOW_MS - 1)).toBe(true)
    expect(resolveDecision(pending, UNDO_WINDOW_MS - 1).status).toBe('pending')
    expect(resolveDecision(pending, UNDO_WINDOW_MS).status).toBe('resolved')
  })

  it('restores an open decision when the choice is undone', () => {
    const pending = startUndoWindow(decision, { kind: 'custom', text: 'Waitlist' }, 0)
    expect(undoDecisionChoice(pending, 1_000).status).toBe('open')
  })

  it('resolves an expired choice instead of undoing it', () => {
    const pending = startUndoWindow(decision, { kind: 'option', optionId: 'opt_1' }, 0)
    expect(undoDecisionChoice(pending, UNDO_WINDOW_MS).status).toBe('resolved')
  })
})
