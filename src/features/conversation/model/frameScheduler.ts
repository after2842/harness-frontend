export type FrameScheduler = {
  schedule: (flush: () => void) => void
  flush: () => void
  cancel: () => void
}

export function createFrameScheduler(
  requestFrame: (callback: () => void) => number = (callback) =>
    requestAnimationFrame(callback),
  cancelFrame: (handle: number) => void = (handle) => cancelAnimationFrame(handle),
): FrameScheduler {
  let handle: number | null = null
  let pending: (() => void) | null = null

  return {
    schedule(flush) {
      pending = flush
      if (handle !== null) {
        return
      }
      handle = requestFrame(() => {
        handle = null
        const next = pending
        pending = null
        next?.()
      })
    },
    flush() {
      if (handle !== null) {
        cancelFrame(handle)
      }
      handle = null
      const next = pending
      pending = null
      next?.()
    },
    cancel() {
      if (handle !== null) {
        cancelFrame(handle)
      }
      handle = null
      pending = null
    },
  }
}
