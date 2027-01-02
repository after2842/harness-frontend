import { useEffect, useRef, useState } from 'react'
import { UNDO_WINDOW_MS } from '@/lib/constants'

type UndoToastProps = {
  expiresAt: number
  onUndo: () => void
  onPause: () => void
  onResume: () => void
}

export function UndoToast({
  expiresAt,
  onUndo,
  onPause,
  onResume,
}: UndoToastProps) {
  const [now, setNow] = useState(() => Date.now())
  const [paused, setPaused] = useState(false)
  const [pausedRemaining, setPausedRemaining] = useState<number | null>(null)
  const onResumeRef = useRef(onResume)

  useEffect(() => {
    onResumeRef.current = onResume
  }, [onResume])

  useEffect(() => {
    if (paused) {
      return
    }
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [paused])

  useEffect(() => {
    return () => {
      onResumeRef.current()
    }
  }, [])

  const remainingMs =
    paused && pausedRemaining !== null
      ? pausedRemaining
      : Math.max(0, expiresAt - now)
  const remaining = Math.max(0, Math.ceil(remainingMs / 1000))
  if (remaining <= 0 && !paused) {
    return null
  }

  const pause = () => {
    if (paused) {
      return
    }
    setPausedRemaining(Math.max(0, expiresAt - Date.now()))
    setPaused(true)
    onPause()
  }
  const resume = () => {
    if (!paused) {
      return
    }
    setPaused(false)
    setPausedRemaining(null)
    setNow(Date.now())
    onResume()
  }

  return (
    <div
      className="mb-3 ml-auto flex w-fit items-center gap-3 rounded-md bg-ink px-4 py-2 text-on-ink"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <span>Starting in {Math.min(remaining, UNDO_WINDOW_MS / 1000)}s</span>
      <button
        type="button"
        className="min-h-tap px-2 font-medium text-on-ink underline"
        onClick={onUndo}
      >
        Undo
      </button>
    </div>
  )
}
