import { Link } from 'react-router'
import { BotAvatar } from '@/features/bots'
import {
  BackIcon,
  Button,
  ButtonLink,
  MentionIcon,
  RefreshIcon,
  SendIcon,
} from '@/components/ui'

function MobileStatusBackLink() {
  return (
    <Link
      to="/tables"
      aria-label="Back to tables"
      className="inline-flex min-h-tap min-w-tap shrink-0 items-center justify-center self-start pane:hidden"
    >
      <BackIcon />
    </Link>
  )
}

export function TableLoadingScreen() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-6">
      <MobileStatusBackLink />
      <div className="h-7 w-48 rounded-md bg-skeleton" />
      <div className="mt-3 h-3 w-64 rounded-md bg-skeleton" />
      <div className="mt-8 flex justify-center gap-8">
        {[0, 1, 2].map((seat) => (
          <div key={seat} className="flex flex-col items-center gap-2">
            <div className="size-11 rounded-full bg-skeleton" />
            <div className="h-3 w-11 rounded-md bg-skeleton" />
          </div>
        ))}
      </div>
      <div className="mt-10 flex flex-1 flex-col gap-6">
        <div className="ml-auto h-11 w-72 rounded-[18px] bg-skeleton" />
        <div className="flex gap-3">
          <div className="size-8 rounded-full bg-skeleton" />
          <div className="flex-1">
            <div className="h-3 w-28 rounded-md bg-skeleton" />
            <div className="mt-2 h-3.5 w-full max-w-md rounded-md bg-skeleton" />
            <div className="mt-2 h-3.5 w-64 rounded-md bg-skeleton" />
          </div>
        </div>
        <p className="mt-auto text-center text-small text-muted">Loading your table…</p>
      </div>
      <div className="mb-4 flex h-14 items-center gap-2 rounded-[28px] border border-line bg-fill px-4 text-muted">
        <MentionIcon />
        <span className="flex-1">Loading…</span>
        <span className="grid size-11 place-items-center rounded-full bg-fill-hover">
          <SendIcon />
        </span>
      </div>
    </main>
  )
}

export function TableErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col px-6 pb-16">
      <div className="pt-2">
        <MobileStatusBackLink />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <BotAvatar
          look={{ shape: 'arch', outlined: true }}
          personality="Calm"
          size={72}
        />
        <h1 className="mt-7 font-display text-display">We couldn’t load this table</h1>
        <p className="mt-2 max-w-md text-[18px] leading-[26px] text-muted">
          Something went wrong on our side. Your conversation is safe.
        </p>
        <div className="mt-7 flex w-full max-w-sm flex-col gap-2 pane:w-auto pane:flex-row">
          <ButtonLink to="/tables" className="pane:order-1 order-2 w-full pane:w-auto">
            Back to tables
          </ButtonLink>
          <Button
            variant="primary"
            className="pane:order-2 order-1 w-full pane:w-auto"
            onClick={onRetry}
          >
            <RefreshIcon size={18} />
            Try again
          </Button>
        </div>
      </div>
    </main>
  )
}

export function TableMissingScreen({
  firstTable,
}: {
  firstTable?: { id: string; title: string }
}) {
  return (
    <main className="flex min-h-dvh flex-col px-6 pb-16">
      <div className="pt-2">
        <MobileStatusBackLink />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="relative mb-6 grid size-36 place-items-center">
          <span className="absolute inset-4 rounded-full border border-dashed border-muted" />
          <span className="absolute top-0">
            <BotAvatar
              look={{ shape: 'triangle', outlined: false }}
              personality="Direct"
              size={52}
            />
          </span>
        </span>
        <p className="text-meta font-bold text-muted">404</p>
        <h1 className="mt-2 font-display text-display">This table isn’t here</h1>
        <p className="mt-2 max-w-sm text-muted">
          It may have been deleted, or the link is wrong.
        </p>
        <div className="mt-7 flex w-full max-w-sm flex-col gap-2 pane:hidden">
          <ButtonLink to="/tables" variant="primary" className="w-full">
            Back to tables
          </ButtonLink>
          <ButtonLink to="/tables/new" className="w-full">
            New table
          </ButtonLink>
        </div>
        <div className="mt-7 hidden pane:block">
          {firstTable ? (
            <ButtonLink to={`/tables/${firstTable.id}`} variant="primary">
              Open {firstTable.title}
            </ButtonLink>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <ButtonLink to="/tables/new" variant="primary">
                New table
              </ButtonLink>
              <ButtonLink to="/tables">Back to tables</ButtonLink>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
