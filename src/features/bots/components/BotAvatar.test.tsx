import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BotAvatar } from './BotAvatar'

describe('BotAvatar', () => {
  it('renders personality eyes for a filled circle', () => {
    const { container } = render(
      <BotAvatar
        look={{ shape: 'circle', outlined: false }}
        personality="Warm"
        title="Maya"
      />,
    )
    expect(container.querySelector('svg')).toHaveAttribute('aria-label', 'Maya')
    expect(container.querySelectorAll('path').length).toBeGreaterThan(1)
  })

  it('renders the new capsule and flower shapes', () => {
    const { rerender, container } = render(
      <BotAvatar look={{ shape: 'capsule', outlined: false }} personality="Direct" />,
    )
    expect(container.querySelector('path')).toBeTruthy()
    rerender(
      <BotAvatar look={{ shape: 'flower', outlined: true }} personality="Calm" />,
    )
    expect(container.querySelector('path')).toBeTruthy()
  })

  it('uses small eyes below 28px', () => {
    const { container } = render(
      <BotAvatar
        look={{ shape: 'circle', outlined: false }}
        personality="Warm"
        size={22}
      />,
    )
    expect(container.querySelectorAll('path').length).toBeGreaterThan(2)
  })
})
