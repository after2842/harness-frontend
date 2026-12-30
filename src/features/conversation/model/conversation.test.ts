import { describe, expect, it } from 'vitest'
import {
  canStopConversation,
  createEmptyConversation,
  interject,
  markBotsArrived,
  removeBotFromConversation,
  resumeConversation,
  runPendingTurns,
  stopConversation,
  visibleReplyAfterInterjection,
} from './conversation'
import { chooseOpenDecision, undoOpenDecision } from './conversation'
import type { ConversationState, Decision, Discussion } from '@/services/types'

const NOW = '2026-03-12T12:00:00.000Z'

function discussingState(): ConversationState {
  const discussion: Discussion = {
    id: 'disc_live',
    status: 'live',
    participantBotIds: ['maya'],
    lines: [{ botId: 'maya', text: 'Let’s pick the launch page first.' }],
  }

  return {
    ...createEmptyConversation(['maya', 'theo', 'iris']),
    phase: 'discussing',
    botsArrived: true,
    timeline: [
      {
        kind: 'message',
        message: {
          id: 'msg_user',
          kind: 'user',
          text: 'We launch in 6 weeks with $2,000. Where do I start?',
          createdAt: NOW,
        },
      },
      { kind: 'discussion', discussionId: discussion.id },
    ],
    discussions: { [discussion.id]: discussion },
    pendingTurns: [
      {
        kind: 'discussionLine',
        discussionId: discussion.id,
        line: { botId: 'theo', text: 'A waitlist tells us who’s listening.' },
      },
      {
        kind: 'endDiscussion',
        discussionId: discussion.id,
        conclusion: 'Most favor a one-page waitlist.',
      },
    ],
  }
}

function openDecision(): Decision {
  return {
    id: 'dec_1',
    question: 'Which launch page should we plan for?',
    status: 'open',
    options: [
      {
        id: 'opt_waitlist',
        title: 'One-page waitlist',
        detail: '$400 · ready Friday',
        reason: 'Starts collecting signups this week.',
        backerBotIds: ['theo', 'iris'],
      },
    ],
  }
}

describe('conversation state machine', () => {
  it('shows a visible reply when the user interjects mid-discussion', () => {
    const next = interject(discussingState(), 'Can we keep Friday?', NOW)
    expect(visibleReplyAfterInterjection(next.timeline, 'Can we keep Friday?')).toBe(
      true,
    )
  })

  it('keeps chronological order around an interjection', () => {
    const next = interject(discussingState(), 'Can we keep Friday?', NOW)
    const kinds = next.timeline.map((entry) =>
      entry.kind === 'message' ? entry.message.kind : entry.kind,
    )
    expect(kinds).toEqual(['user', 'discussion', 'user', 'bot'])
    expect(next.discussions.disc_live?.status).toBe('complete')
    expect(next.pendingTurns[0]?.kind).toBe('startDiscussion')

    const continued = runPendingTurns(next, NOW)
    const continuedKinds = continued.timeline.map((entry) =>
      entry.kind === 'message' ? entry.message.kind : entry.kind,
    )
    expect(continuedKinds).toEqual(['user', 'discussion', 'user', 'bot', 'discussion'])
  })

  it('resolves a decision only through an explicit custom answer', () => {
    const state: ConversationState = {
      ...createEmptyConversation(['maya', 'theo', 'iris']),
      phase: 'awaitingDecision',
      botsArrived: true,
      decision: openDecision(),
    }
    const pending = chooseOpenDecision(
      state,
      { kind: 'custom', text: 'A single landing page with a waitlist form' },
      1_000,
    )
    expect(pending.decision?.status).toBe('pending')
    expect(pending.phase).toBe('undoWindow')
  })

  it('treats every composer message as chat while a decision is open', () => {
    const state: ConversationState = {
      ...createEmptyConversation(['maya', 'theo', 'iris']),
      phase: 'awaitingDecision',
      botsArrived: true,
      decision: openDecision(),
      timeline: [{ kind: 'decision', decisionId: 'dec_1' }],
    }
    const question = interject(state, 'What would the waitlist include?', NOW)
    expect(question.decision?.status).toBe('open')
    expect(
      visibleReplyAfterInterjection(
        question.timeline,
        'What would the waitlist include?',
      ),
    ).toBe(true)

    const statement = interject(
      state,
      'A single landing page with a waitlist form',
      NOW,
    )
    expect(statement.decision?.status).toBe('open')
    expect(
      visibleReplyAfterInterjection(
        statement.timeline,
        'A single landing page with a waitlist form',
      ),
    ).toBe(true)
  })

  it('offers Stop only after bots arrive, and Resume continues', () => {
    const joining = {
      ...createEmptyConversation([]),
      pendingTurns: [{ kind: 'join' as const, botId: 'maya' }],
    }
    expect(canStopConversation(joining)).toBe(false)
    expect(stopConversation(joining).phase).toBe('joining')

    const arrived = markBotsArrived({
      ...discussingState(),
      botsArrived: false,
      phase: 'joining',
    })
    expect(canStopConversation(arrived)).toBe(true)

    const stopped = stopConversation(discussingState())
    expect(stopped.phase).toBe('stopped')
    expect(stopped.pausedTurns.length).toBeGreaterThan(0)

    const resumed = runPendingTurns(resumeConversation(stopped), NOW)
    expect(resumed.phase).not.toBe('stopped')
    expect(resumed.discussions.disc_live?.lines.length).toBeGreaterThan(1)
  })

  it('never lets a removed bot reply', () => {
    const withoutTheo = removeBotFromConversation(discussingState(), 'theo')
    const advanced = runPendingTurns(withoutTheo, NOW)
    const theoLines =
      advanced.discussions.disc_live?.lines.filter((line) => line.botId === 'theo') ??
      []
    expect(theoLines).toHaveLength(0)

    const reply = interject(
      { ...withoutTheo, askOnlyBotId: 'theo', pendingTurns: [] },
      'Theo, what do you think?',
      NOW,
    )
    const last = reply.timeline.at(-1)
    expect(last?.kind).toBe('message')
    if (last?.kind === 'message' && last.message.kind === 'bot') {
      expect(last.message.botId).not.toBe('theo')
    }
  })

  it('keeps past messages after every bot is removed', () => {
    const start = discussingState()
    const empty = ['maya', 'theo', 'iris'].reduce(
      (state, botId) => removeBotFromConversation(state, botId),
      start,
    )
    expect(empty.seatedBotIds).toEqual([])
    expect(empty.timeline).toEqual(start.timeline)
    expect(empty.discussions.disc_live?.lines).toEqual(
      start.discussions.disc_live?.lines,
    )
  })

  it('reopens a decision during the undo window', () => {
    const state: ConversationState = {
      ...createEmptyConversation(['maya']),
      phase: 'awaitingDecision',
      botsArrived: true,
      decision: openDecision(),
    }
    const pending = chooseOpenDecision(
      state,
      { kind: 'option', optionId: 'opt_waitlist' },
      1_000,
    )
    const undone = undoOpenDecision(pending)
    expect(undone.decision?.status).toBe('open')
    expect(undone.phase).toBe('awaitingDecision')
  })
})
