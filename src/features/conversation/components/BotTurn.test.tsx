import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BotTurn } from './BotTurn'
import type { Bot, MessagePart } from '@/services/types'

const maya: Bot = {
  id: 'maya',
  name: 'Maya',
  role: 'Planner',
  job: 'Plans the work.',
  personality: 'Warm',
  look: { shape: 'circle', outlined: false },
}

const workParts: MessagePart[] = [
  {
    type: 'reasoning',
    id: 'r1',
    text: 'Checking what the table already knows.',
    done: true,
    durationMs: 8000,
  },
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
  { type: 'text', id: 'msg_1-text', text: 'Plan first.' },
]

describe('BotTurn', () => {
  it('renders a folded worked label and opens the work panel', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    const { rerender } = render(
      <BotTurn
        bot={maya}
        message={{ id: 'msg_1', text: 'Plan first.', parts: workParts, workDurationMs: 8000 }}
        working={false}
        concurrentBots={false}
        expanded={false}
        onToggle={onToggle}
      />,
    )
    const toggle = screen.getByRole('button', { name: /Worked for 8s · 2 steps/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Plan first.')).toBeVisible()
    await user.click(toggle)
    expect(onToggle).toHaveBeenCalled()
    rerender(
      <BotTurn
        bot={maya}
        message={{ id: 'msg_1', text: 'Plan first.', parts: workParts, workDurationMs: 8000 }}
        working={false}
        concurrentBots={false}
        expanded
        onToggle={onToggle}
      />,
    )
    expect(screen.getByRole('button', { name: /Worked for 8s · 2 steps/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByText('Checking what the table already knows.')).toBeVisible()
    expect(screen.getByText('Searched "waitlist tools" · 5 results')).toBeVisible()
  })

  it('shows a tool failure sentence on an expandable line', () => {
    const parts: MessagePart[] = [
      ...workParts,
      {
        type: 'tool',
        id: 'c2',
        callId: 'c2',
        name: 'open',
        label: 'Opening stripe.com',
        args: 'stripe.com',
        ok: false,
        errorMessage: 'Couldn’t open stripe.com. Answered without it.',
      },
    ]
    render(
      <BotTurn
        bot={maya}
        message={{ id: 'msg_1', text: 'Plan first.', parts, workDurationMs: 8000 }}
        working={false}
        concurrentBots={false}
        expanded={false}
        onToggle={() => undefined}
      />,
    )
    const failure = screen.getByRole('button', {
      name: 'Couldn’t open stripe.com. Answered without it.',
    })
    expect(failure).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps arrived text and shows Stopped', () => {
    render(
      <BotTurn
        bot={maya}
        message={{
          id: 'msg_1',
          text: 'Plan the',
          parts: [
            { type: 'reasoning', id: 'r1', text: 'Checking.', done: false },
            { type: 'text', id: 'msg_1-text', text: 'Plan the' },
          ],
          stopped: true,
          workDurationMs: 2000,
        }}
        working={false}
        concurrentBots={false}
        expanded={false}
        onToggle={() => undefined}
      />,
    )
    expect(screen.getByText('Plan the')).toBeVisible()
    expect(screen.getByText('Stopped')).toBeVisible()
    expect(screen.getByRole('button', { name: /Worked for 2s · 1 step/ })).toBeVisible()
  })

  it('shows one live step per bot when several bots are working', () => {
    const parts: MessagePart[] = [
      { type: 'reasoning', id: 'r1', text: 'Checking.', done: true, durationMs: 400 },
      {
        type: 'tool',
        id: 'c1',
        callId: 'c1',
        name: 'search',
        label: 'Searching the web',
        args: '',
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
    render(
      <BotTurn
        bot={maya}
        message={{ id: 'msg_1', text: '', parts }}
        working
        concurrentBots
        expanded={false}
        onToggle={() => undefined}
      />,
    )
    expect(screen.getByText('Reading stripe.com/pricing…')).toBeVisible()
    expect(screen.queryByText('Thinking…')).not.toBeInTheDocument()
    expect(screen.queryByText('Searching the web…')).not.toBeInTheDocument()
    expect(screen.queryByText('+1 more')).not.toBeInTheDocument()
  })
})
