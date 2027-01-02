import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { BotMenu } from '@/features/bots/components/BotMenu'
import { BotPanel } from '@/features/bots/components/BotPanel'
import { SeatRow } from '@/features/bots/components/SeatRow'
import { MAX_BOTS_PER_TABLE } from '@/features/bots/model/constants'
import { CLOSED_PANEL, type BotPanelState } from '@/features/bots/model/botPanel'
import { botsForIds, botsForTable } from '@/features/tables/model/tables'
import { TableMenu } from '@/features/tables/components/TableMenu'
import { ConversationView } from '@/features/conversation/components/ConversationView'
import { Button } from '@/components/ui'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import type { Bot } from '@/services/types'

export function TablePage() {
  const { tableId } = useParams()
  const loadTable = useRoundtableStore((state) => state.loadTable)
  const tables = useRoundtableStore((state) => state.tables)
  const bots = useRoundtableStore((state) => state.bots)
  const addBot = useRoundtableStore((state) => state.addBot)
  const removeBot = useRoundtableStore((state) => state.removeBot)
  const askOnlyBot = useRoundtableStore((state) => state.askOnlyBot)
  const sendMessage = useRoundtableStore((state) => state.sendMessage)
  const stopConversation = useRoundtableStore((state) => state.stopConversation)
  const resumeConversation = useRoundtableStore((state) => state.resumeConversation)
  const chooseDecision = useRoundtableStore((state) => state.chooseDecision)
  const customAnswerDecision = useRoundtableStore((state) => state.customAnswerDecision)
  const undoDecision = useRoundtableStore((state) => state.undoDecision)
  const pauseDecisionUndo = useRoundtableStore((state) => state.pauseDecisionUndo)
  const resumeDecisionUndo = useRoundtableStore((state) => state.resumeDecisionUndo)
  const subscribeToTable = useRoundtableStore((state) => state.subscribeToTable)
  const refreshTable = useRoundtableStore((state) => state.refreshTable)
  const actionError = useRoundtableStore((state) => state.actionError)
  const clearActionError = useRoundtableStore((state) => state.clearActionError)
  const load = useRoundtableStore((state) =>
    tableId ? state.tableLoads[tableId] : undefined,
  )

  const [menuBot, setMenuBot] = useState<Bot | null>(null)
  const [panel, setPanel] = useState<BotPanelState>(CLOSED_PANEL)
  const [removedBot, setRemovedBot] = useState<Bot | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(false)

  useEffect(() => {
    if (tableId) {
      void loadTable(tableId)
    }
  }, [loadTable, tableId])

  useEffect(() => {
    if (!tableId) {
      return
    }
    return subscribeToTable(tableId, () => {
      void refreshTable(tableId)
    })
  }, [refreshTable, subscribeToTable, tableId])

  if (!tableId) {
    return null
  }

  if (!load || load.loading) {
    return (
      <main className="flex min-h-dvh flex-col px-6 py-8">
        <p className="mt-auto text-center text-muted">Loading your table…</p>
        <div className="mx-auto mt-4 flex h-14 w-full max-w-3xl items-center rounded-full border border-line bg-fill px-4 text-muted">
          Loading…
        </div>
      </main>
    )
  }

  if (load.error) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-title">We couldn’t load this table</h1>
        <p className="mt-2 max-w-sm text-muted">
          Something went wrong on our side. Your conversation is safe.
        </p>
        <div className="mt-6 flex gap-2">
          <Link to="/tables">
            <Button>Back to tables</Button>
          </Link>
          <Button variant="primary" onClick={() => void loadTable(tableId)}>
            Try again
          </Button>
        </div>
      </main>
    )
  }

  if (load.missing || !load.table) {
    const first = tables[0]
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <p className="text-meta text-muted">404</p>
        <h1 className="mt-2 font-display text-title">This table isn’t here</h1>
        {first ? (
          <Link to={`/tables/${first.id}`} className="mt-6">
            <Button variant="primary">Open {first.title}</Button>
          </Link>
        ) : (
          <Link to="/tables/new" className="mt-6">
            <Button variant="primary">New table</Button>
          </Link>
        )}
      </main>
    )
  }

  const table = load.table
  const seated = botsForTable(table, bots)
  const joiningBots = botsForIds(
    table.conversation.pendingTurns
      .filter((turn) => turn.kind === 'join')
      .map((turn) => turn.botId),
    bots,
  )
  const atLimit = seated.length >= MAX_BOTS_PER_TABLE
  const limitReasonId = 'bot-limit-reason'
  const joining = table.conversation.phase === 'joining' || !table.conversation.botsArrived
  const liveDiscussion = Object.values(table.conversation.discussions).find(
    (discussion) => discussion.status === 'live',
  )
  const nextTurn = table.conversation.pendingTurns[0]
  const speakingBotId =
    table.conversation.phase === 'joining' || table.conversation.phase === 'discussing'
      ? (liveDiscussion?.lines.at(-1)?.botId ??
        (nextTurn?.kind === 'botMessage' || nextTurn?.kind === 'reply'
          ? nextTurn.botId
          : undefined))
      : undefined

  return (
    <div className="flex min-h-dvh">
      <main className="mx-auto flex min-h-dvh w-full min-w-0 max-w-3xl flex-1 flex-col px-5 py-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Link
              to="/tables"
              className="mb-2 inline-flex min-h-tap items-center text-small md:hidden"
            >
              Back to tables
            </Link>
            <h1 className="truncate font-display text-title">{table.title}</h1>
            {joining ? (
              <p className="mt-1 text-small text-muted">Bots are joining</p>
            ) : (
              <button
                type="button"
                className="mt-1 flex min-h-tap max-w-full items-center gap-1 truncate text-small text-muted"
                onClick={() => setSummaryOpen((open) => !open)}
                aria-expanded={summaryOpen}
              >
                <span className="shrink-0">On the table</span>
                <b className="truncate font-medium text-ink">{table.summary.shortLine}</b>
                <span aria-hidden="true">{summaryOpen ? '▴' : '▾'}</span>
              </button>
            )}
            {summaryOpen ? (
              <dl className="mt-2 grid gap-2 rounded-md border border-line bg-surface px-3 py-2 text-small">
                {table.summary.facts.map((fact) => (
                  <div key={fact.label} className="flex justify-between gap-3">
                    <dt className="text-muted">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              aria-disabled={atLimit}
              aria-describedby={atLimit ? limitReasonId : undefined}
              onClick={() => {
                if (!atLimit) {
                  setPanel({ kind: 'add' })
                }
              }}
            >
              {atLimit ? 'Add a bot' : '+ Add a bot'}
            </Button>
            <TableMenu tableId={table.id} title={table.title} />
          </div>
        </div>
        {atLimit ? (
          <p id={limitReasonId} className="mt-2 text-small text-muted">
            This table already has {MAX_BOTS_PER_TABLE} bots.
          </p>
        ) : null}
        {actionError ? (
          <p className="mt-3 text-small" role="alert">
            {actionError}{' '}
            <button type="button" className="underline" onClick={clearActionError}>
              Dismiss
            </button>
          </p>
        ) : null}
        <div className="relative">
          <SeatRow
            bots={seated}
            joiningBots={joiningBots}
            selectedBotId={menuBot?.id}
            speakingBotId={speakingBotId}
            askOnlyBotId={table.conversation.askOnlyBotId}
            onSelect={(bot) => setMenuBot(bot)}
          />
          {menuBot ? (
            <BotMenu
              bot={menuBot}
              open
              onOpenChange={(open) => {
                if (!open) {
                  setMenuBot(null)
                }
              }}
              onAskOnly={() => {
                void askOnlyBot(table.id, menuBot.id).catch(() => undefined)
                setMenuBot(null)
              }}
              onReplace={() => {
                setPanel({ kind: 'replace', botId: menuBot.id })
                setMenuBot(null)
              }}
              onEdit={() => {
                setPanel({ kind: 'edit', botId: menuBot.id })
                setMenuBot(null)
              }}
              onRemove={() => {
                void removeBot(table.id, menuBot.id)
                  .then(() => {
                    setRemovedBot(menuBot)
                    setMenuBot(null)
                  })
                  .catch(() => undefined)
              }}
            />
          ) : null}
        </div>
        {seated.length === 0 && joiningBots.length === 0 ? (
          <>
            <ConversationView
              table={table}
              bots={bots}
              onSend={(text) => {
                void sendMessage(table.id, text)
              }}
              onStop={() => {
                void stopConversation(table.id)
              }}
              onResume={() => {
                void resumeConversation(table.id)
              }}
              onChoose={(optionId) => {
                void chooseDecision(table.id, optionId)
              }}
              onCustom={(text) => {
                void customAnswerDecision(table.id, text)
              }}
              onUndo={() => {
                void undoDecision(table.id)
              }}
              onPauseUndo={() => {
                void pauseDecisionUndo(table.id)
              }}
              onResumeUndo={() => {
                void resumeDecisionUndo(table.id)
              }}
              onClearAskOnly={() => {
                void askOnlyBot(table.id, null).catch(() => undefined)
              }}
            />
            <section className="mt-6 text-center">
              <h2 className="font-display text-title">It’s quiet in here</h2>
              <p className="mt-2 text-muted">
                Add a bot to pick the conversation back up.
              </p>
              <Button
                className="mt-5"
                variant="primary"
                onClick={() => setPanel({ kind: 'add' })}
              >
                Add a bot
              </Button>
            </section>
          </>
        ) : (
          <ConversationView
            table={table}
            bots={bots}
            onSend={(text) => {
              void sendMessage(table.id, text)
            }}
            onStop={() => {
              void stopConversation(table.id)
            }}
            onResume={() => {
              void resumeConversation(table.id)
            }}
            onChoose={(optionId) => {
              void chooseDecision(table.id, optionId)
            }}
            onCustom={(text) => {
              void customAnswerDecision(table.id, text)
            }}
            onUndo={() => {
              void undoDecision(table.id)
            }}
            onPauseUndo={() => {
              void pauseDecisionUndo(table.id)
            }}
            onResumeUndo={() => {
              void resumeDecisionUndo(table.id)
            }}
            onClearAskOnly={() => {
              void askOnlyBot(table.id, null).catch(() => undefined)
            }}
          />
        )}
        {removedBot ? (
          <div className="mt-auto mb-4 flex items-center justify-between rounded-md bg-ink px-4 py-3 text-on-ink">
            <span>Removed {removedBot.name}</span>
            <button
              type="button"
              className="min-h-tap px-3 font-medium text-on-ink underline"
              onClick={() => {
                void addBot(table.id, removedBot.id)
                  .then(() => setRemovedBot(null))
                  .catch(() => undefined)
              }}
            >
              Undo
            </button>
          </div>
        ) : null}
      </main>
      <BotPanel
        table={table}
        bots={bots}
        tables={tables}
        seatedLooks={seated.map((bot) => bot.look)}
        panel={panel}
        onPanelChange={setPanel}
      />
    </div>
  )
}
