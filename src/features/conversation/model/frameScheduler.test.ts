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

  it('writes a pending flush immediately', () => {
    const frames: Array<() => void> = []
    const cancelled: number[] = []
    const scheduler = createFrameScheduler(
      (callback) => {
        frames.push(callback)
        return frames.length
      },
      (handle) => {
        cancelled.push(handle)
      },
    )
    const flush = vi.fn()
    scheduler.schedule(flush)
    scheduler.flush()
    expect(flush).toHaveBeenCalledTimes(1)
    expect(cancelled).toEqual([1])
    frames[0]?.()
    expect(flush).toHaveBeenCalledTimes(1)
  })
})
