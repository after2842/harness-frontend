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
})
