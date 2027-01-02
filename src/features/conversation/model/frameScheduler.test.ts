import { describe, expect, it, vi } from 'vitest'
import { createFrameScheduler } from './frameScheduler'

describe('createFrameScheduler', () => {
  it('flushes once per animation frame', () => {
    const frames: Array<() => void> = []
    const scheduler = createFrameScheduler((callback) => {
      frames.push(callback)
      return frames.length
    })
    const flush = vi.fn()
    scheduler.schedule(flush)
    scheduler.schedule(flush)
    expect(flush).not.toHaveBeenCalled()
    frames[0]?.()
    expect(flush).toHaveBeenCalledTimes(1)
  })
})
