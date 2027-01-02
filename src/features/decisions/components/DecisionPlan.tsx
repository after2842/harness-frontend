import { BotAvatar } from '@/features/bots'
import type { Bot, DecisionPlan as DecisionPlanData } from '@/services/types'

type DecisionPlanProps = {
  plan: DecisionPlanData
  seatedBotIds: string[]
  bots: Map<string, Bot>
}

export function DecisionPlan({ plan, seatedBotIds, bots }: DecisionPlanProps) {
  const dissenter = seatedBotIds.includes(plan.dissentBotId)
    ? bots.get(plan.dissentBotId)
    : undefined

  return (
    <section className="mb-4" tabIndex={-1} data-decision-result="">
      <p className="text-small text-muted">You chose: {plan.choiceLabel}</p>
      <h2 className="mt-1 font-display text-title">Here’s the plan for that.</h2>
      <ol className="mt-4">
        {plan.steps.map((step, stepIndex) => (
          <li
            key={step.when}
            className="flex items-start gap-3 border-b border-line py-3"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fill text-small font-medium">
              {stepIndex + 1}
            </span>
            <div className="min-w-0">
              <p className="text-small text-muted">{step.when}</p>
              <p className="font-medium break-words whitespace-pre-wrap">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3 rounded-md bg-fill px-4 py-3">
        <p className="text-small break-words whitespace-pre-wrap">
          <b className="font-medium">Left out:</b> {plan.leftOut}
        </p>
        {dissenter ? (
          <p className="mt-2 flex items-start gap-2 text-small">
            <BotAvatar
              look={dissenter.look}
              personality={dissenter.personality}
              size={22}
            />
            <span className="min-w-0 break-words whitespace-pre-wrap">
              <b className="font-medium">{dissenter.name} disagrees:</b>{' '}
              {plan.dissentText}
            </span>
          </p>
        ) : null}
      </div>
    </section>
  )
}
