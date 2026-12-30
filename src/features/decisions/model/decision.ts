import { UNDO_WINDOW_MS } from '@/lib/constants'
import type { Decision, DecisionChoice } from '@/services/types'

export function openDecision(decision: Decision): Decision {
  return {
    ...decision,
    status: 'open',
    choice: undefined,
    undoExpiresAt: undefined,
  }
}

export function startUndoWindow(
  decision: Decision,
  choice: DecisionChoice,
  now: number,
): Decision {
  if (decision.status !== 'open') {
    return decision
  }

  return {
    ...decision,
    status: 'pending',
    choice,
    undoExpiresAt: now + UNDO_WINDOW_MS,
  }
}

export function undoDecisionChoice(decision: Decision, now: number): Decision {
  if (decision.status !== 'pending') {
    return decision
  }

  if (!isUndoWindowOpen(decision, now)) {
    return resolveDecision(decision, now)
  }

  return openDecision(decision)
}

export function resolveDecision(decision: Decision, now: number): Decision {
  if (decision.status !== 'pending') {
    return decision
  }

  if (decision.undoExpiresAt !== undefined && now < decision.undoExpiresAt) {
    return decision
  }

  return {
    ...decision,
    status: 'resolved',
    undoExpiresAt: undefined,
  }
}

export function isUndoWindowOpen(decision: Decision, now: number): boolean {
  return (
    decision.status === 'pending' &&
    decision.undoExpiresAt !== undefined &&
    now < decision.undoExpiresAt
  )
}
