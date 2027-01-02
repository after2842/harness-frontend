import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SeatRow } from './SeatRow'
import type { Bot } from '@/services/types'

const maya: Bot = {
  id: 'maya',
  name: 'Maya',
  role: 'Planner',
  job: 'Plans the week.',
  personality: 'Warm',
  look: { shape: 'circle', outlined: false },
}

describe('SeatRow', () => {
  it('marks the speaking seat for the one-shot motion', () => {
    const { container } = render(
      <SeatRow bots={[maya]} speakingBotId="maya" onSelect={() => undefined} />,
    )
    const seat = container.querySelector('.seat-avatar')
    expect(seat).toHaveClass('is-speaking')
    expect(seat).toHaveAttribute('data-personality', 'Warm')
    expect(seat).not.toHaveClass('-translate-y-2')
  })

  it('dims only the avatar in ask-only mode and keeps the name on muted', () => {
    const theo: Bot = {
      ...maya,
      id: 'theo',
      name: 'Theo',
    }
    const { container } = render(
      <SeatRow bots={[maya, theo]} askOnlyBotId="maya" onSelect={() => undefined} />,
    )
    const theoSeat = container.querySelector('button:nth-of-type(2)')
    const avatar = theoSeat?.querySelector('.seat-avatar')
    const name = theoSeat?.querySelector('span:last-of-type')
    expect(theoSeat).not.toHaveClass('opacity-40')
    expect(avatar).toHaveClass('opacity-40')
    expect(name).toHaveClass('text-muted')
    expect(name).not.toHaveClass('opacity-40')
  })
})
