import { BotAvatar } from '@/features/bots'
import { Button, PlusIcon } from '@/components/ui'
import { DecisionPlan } from './DecisionPlan'
import type { Bot, Decision } from '@/services/types'

type DecisionBlockProps = {
  decision: Decision
  seatedBotIds: string[]
  bots: Map<string, Bot>
  customOpen: boolean
  customText: string
  onCustomOpen: (open: boolean) => void
  onCustomText: (text: string) => void
  onChoose: (optionId: string) => void
  onCustom: (text: string) => void
}

export function DecisionBlock({
  decision,
  seatedBotIds,
  bots,
  customOpen,
  customText,
  onCustomOpen,
  onCustomText,
  onChoose,
  onCustom,
}: DecisionBlockProps) {
  const choice = decision.choice
  const chosen =
    choice?.kind === 'option'
      ? decision.options.find((option) => option.id === choice.optionId)
      : undefined
  const customChoice = choice?.kind === 'custom' ? choice.text : null
  const settled = decision.status !== 'open'
  const plan = decision.plan ?? null

  if (settled && plan && decision.status === 'resolved') {
    return (
      <DecisionPlan plan={plan} seatedBotIds={seatedBotIds} bots={bots} />
    )
  }

  if (settled) {
    return (
      <section
        className="mb-4 flex items-start gap-3 rounded-md bg-fill px-4 py-3 outline-none focus:shadow-[inset_0_0_0_2px_var(--ink)]"
        tabIndex={-1}
        data-decision-result=""
      >
        <span aria-hidden="true" className="mt-0.5 text-small">
          ✓
        </span>
        <div className="min-w-0">
          <p className="font-medium break-words whitespace-pre-wrap">
            {chosen?.title ?? customChoice ?? 'Your choice'}
          </p>
          <p className="text-small text-muted">
            You chose this
            {chosen ? ` · ${chosen.detail}` : ''}
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className="mb-4">
      <p
        data-your-call=""
        className="inline-flex scroll-mt-3 items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-small font-bold"
      >
        <span className="size-2.5 rounded-full bg-accent" />
        Your call
      </p>
      <h2 className="mt-3 font-display text-title">{decision.question}</h2>
      <div className="mt-4 grid gap-2.5">
        {decision.options.map((option) => {
          const backers = option.backerBotIds
            .map((id) => bots.get(id))
            .filter((bot): bot is Bot => Boolean(bot))
          const names = backers.map((bot) => bot.name)
          const who =
            names.length === 0
              ? ''
              : names.length === 1
                ? `${names[0]} backs this.`
                : `${names.slice(0, -1).join(', ')} & ${names.at(-1)} back this.`
          return (
            <button
              key={option.id}
              type="button"
              aria-label={`Choose ${option.title}`}
              className="flex w-full min-w-0 items-start gap-3 rounded-md border border-line-strong bg-surface px-4 py-3.5 text-left hover:border-ink"
              onClick={() => onChoose(option.id)}
            >
              <div className="min-w-0 flex-1">
                <p>
                  <b className="font-medium">{option.title}</b>
                  <span className="mt-0.5 block text-small text-muted sm:mt-0 sm:ml-2 sm:inline">
                    {option.detail}
                  </span>
                </p>
                <p className="mt-2 flex w-full items-start gap-2 text-small">
                  <span className="mt-0.5 flex -space-x-1">
                    {backers.map((bot) => (
                      <BotAvatar
                        key={bot.id}
                        look={bot.look}
                        personality={bot.personality}
                        size={18}
                      />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    <b className="font-medium">{who}</b>{' '}
                    <span className="text-muted">{option.reason}</span>
                  </span>
                </p>
              </div>
              <span className="inline-flex min-h-tap shrink-0 items-center self-center rounded-full border-[1.5px] border-line-strong px-4 text-small font-medium">
                Choose
              </span>
            </button>
          )
        })}
        <div
          className={
            customOpen
              ? 'rounded-md border border-line-strong p-3'
              : 'rounded-md border border-dashed border-line-strong'
          }
        >
          {customOpen ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (customText.trim()) {
                  onCustom(customText.trim())
                  onCustomText('')
                  onCustomOpen(false)
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  onCustomOpen(false)
                }
              }}
            >
              <p className="font-medium">Something else</p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  autoFocus
                  value={customText}
                  onChange={(event) => onCustomText(event.target.value)}
                  placeholder="Type your own answer"
                  aria-label="Something else"
                  className="min-h-tap w-full min-w-0 rounded-md border border-line-strong px-3 placeholder:text-muted sm:flex-1"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => onCustomOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!customText.trim()}
                    aria-label="Choose custom answer"
                  >
                    Choose
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="flex min-h-tap w-full items-center gap-2 px-4 font-medium"
              onClick={() => onCustomOpen(true)}
            >
              <PlusIcon size={16} />
              Something else
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
