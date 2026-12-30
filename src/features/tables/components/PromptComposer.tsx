import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { BotAvatar } from '@/features/bots'
import { Button, Chip } from '@/components/ui'
import { cn } from '@/lib/cn'
import { PROMPT_MAX_LENGTH, SUGGESTION_CHIPS } from '../model/constants'

type PromptComposerProps = {
  heading: string
  submitLabel?: string
  onSubmit: (prompt: string) => void | Promise<void>
}

const LONG_PROMPT_CHARS = 70

export function PromptComposer({
  heading,
  submitLabel = 'Start',
  onSubmit,
}: PromptComposerProps) {
  const [prompt, setPrompt] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const composingRef = useRef(false)
  const trimmed = prompt.trim()
  const canStart = trimmed.length > 0 && !submitting
  const long = prompt.length > LONG_PROMPT_CHARS || prompt.includes('\n')

  useEffect(() => {
    const field = fieldRef.current
    if (!field) {
      return
    }
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight}px`
  }, [prompt, long])

  const submit = async () => {
    if (!canStart) {
      return
    }
    setSubmitting(true)
    try {
      await onSubmit(trimmed.slice(0, PROMPT_MAX_LENGTH))
    } finally {
      setSubmitting(false)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) {
      return
    }
    if (composingRef.current || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    void submit()
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-5 pb-12 text-center">
      <h1 className="font-display text-[clamp(2.25rem,4.4vw,3.5rem)] leading-tight md:whitespace-nowrap">
        {heading}
      </h1>
      <p className="mt-3 text-muted">A few bots will sit down and help.</p>
      <form
        className="mt-10 flex w-full flex-col items-center"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div
          className={cn(
            'relative flex w-[min(400px,86vw)] flex-col items-center justify-center gap-4 border-[1.5px] border-ink bg-surface px-14 py-12 transition-colors duration-120 ease-soft hover:border-muted has-[textarea:focus]:border-ink has-[textarea:focus]:shadow-[inset_0_0_0_1px_var(--ink)]',
            long ? 'w-[min(500px,100%)] rounded-lg' : 'aspect-square rounded-full',
          )}
        >
          {!long ? (
            <>
              <span className="absolute top-[18%] left-[8%]">
                <BotAvatar
                  look={{ shape: 'circle', outlined: false }}
                  personality="Warm"
                  size={50}
                />
              </span>
              <span className="absolute -top-2 left-1/2 -translate-x-1/2">
                <BotAvatar
                  look={{ shape: 'triangle', outlined: false }}
                  personality="Direct"
                  size={50}
                />
              </span>
              <span className="absolute top-[18%] right-[8%]">
                <BotAvatar
                  look={{ shape: 'arch', outlined: true }}
                  personality="Calm"
                  size={50}
                />
              </span>
            </>
          ) : null}
          <label className="sr-only" htmlFor="table-prompt">
            What do you need help with?
          </label>
          <textarea
            id="table-prompt"
            ref={fieldRef}
            value={prompt}
            maxLength={PROMPT_MAX_LENGTH}
            rows={2}
            placeholder="e.g. We launch in 6 weeks with $2,000. Where do I start?"
            className={cn(
              'w-full resize-none bg-transparent text-center text-[18px] leading-[25px] outline-none',
              long ? 'text-left' : null,
            )}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={onKeyDown}
            onCompositionStart={() => {
              composingRef.current = true
            }}
            onCompositionEnd={() => {
              composingRef.current = false
            }}
          />
          <Button
            type="submit"
            variant="accent"
            disabled={!canStart}
            aria-busy={submitting}
            className="min-h-12 gap-2.5 pr-1.5 text-body"
          >
            {submitLabel}
            <span className="grid size-8 place-items-center rounded-full bg-ink text-on-ink">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Button>
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {SUGGESTION_CHIPS.map((chip) => (
            <Chip
              key={chip.label}
              onClick={() => {
                setPrompt(chip.prompt)
                fieldRef.current?.focus()
              }}
            >
              {chip.label}
            </Chip>
          ))}
        </div>
      </form>
    </section>
  )
}
