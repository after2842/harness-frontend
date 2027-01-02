import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { BotAvatar } from '@/features/bots'
import {
  IconButton,
  MentionIcon,
  SendIcon,
  StopIcon,
} from '@/components/ui'
import { writeComposerDraft } from '../model/composerDrafts'
import type { Bot } from '@/services/types'

type ComposerProps = {
  tableId: string
  draft: string
  asked?: Bot
  placeholder: string
  showStop: boolean
  onDraftChange: (value: string) => void
  onSend: (text: string) => void
  onStop: () => void
  onClearAskOnly: () => void
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  return window.matchMedia('(pointer: coarse)').matches
}

export function Composer({
  tableId,
  draft,
  asked,
  placeholder,
  showStop,
  onDraftChange,
  onSend,
  onStop,
  onClearAskOnly,
}: ComposerProps) {
  const composingRef = useRef(false)
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const field = fieldRef.current
    if (!field) {
      return
    }
    field.style.height = 'auto'
    field.style.height = `${Math.min(field.scrollHeight, 160)}px`
  }, [draft])

  const submit = () => {
    const text = draft.trim()
    if (!text) {
      return
    }
    onSend(text)
    onDraftChange('')
    writeComposerDraft(tableId, '')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) {
      return
    }
    if (composingRef.current || event.nativeEvent.isComposing) {
      return
    }
    if (isTouchDevice()) {
      return
    }
    event.preventDefault()
    submit()
  }

  return (
    <form
      className="mb-4 flex w-full min-w-0 items-end gap-1 overflow-hidden rounded-[28px] border border-line-strong bg-surface py-1.5 pr-1.5 pl-3 hover:border-muted has-[textarea:focus]:border-ink"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        submit()
      }}
    >
      {asked ? (
        <span className="mb-1.5 inline-flex min-h-tap max-w-[42%] min-w-0 items-center gap-1.5 rounded-full bg-fill px-2">
          <BotAvatar look={asked.look} personality={asked.personality} size={22} />
          <span className="truncate text-small font-medium">{asked.name}</span>
          <button
            type="button"
            className="grid min-h-tap min-w-tap place-items-center rounded-full text-muted hover:bg-fill-hover"
            aria-label={`Stop asking only ${asked.name}`}
            onClick={onClearAskOnly}
          >
            ×
          </button>
        </span>
      ) : (
        <span className="mb-2.5 text-muted" aria-hidden="true">
          <MentionIcon />
        </span>
      )}
      <textarea
        ref={fieldRef}
        value={draft}
        rows={1}
        cols={1}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-tap min-w-0 flex-1 resize-none bg-transparent py-2.5 text-body outline-none placeholder:text-muted"
        onChange={(event) => {
          onDraftChange(event.target.value)
          writeComposerDraft(tableId, event.target.value)
        }}
        onKeyDown={onKeyDown}
        onCompositionStart={() => {
          composingRef.current = true
        }}
        onCompositionEnd={() => {
          composingRef.current = false
        }}
      />
      {showStop ? (
        <button
          type="button"
          className="mb-0.5 inline-flex min-h-tap items-center gap-2 rounded-full bg-ink px-4 text-small font-medium text-on-ink"
          aria-label="Stop"
          onClick={onStop}
        >
          <StopIcon size={16} />
          Stop
        </button>
      ) : (
        <IconButton
          label="Send"
          tone="send"
          type="submit"
          disabled={!draft.trim()}
        >
          <SendIcon />
        </IconButton>
      )}
    </form>
  )
}
