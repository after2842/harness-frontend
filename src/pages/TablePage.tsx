import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  BotMenu,
  BotPanel,
  CLOSED_PANEL,
  MAX_BOTS_PER_TABLE,
  REMOVE_UNDO_MS,
  SeatRow,
  type BotPanelHandle,
  type BotPanelState,
} from '@/features/bots'
import { botsForIds, botsForTable, firstTableForList, TableMenu } from '@/features/tables'
import { ConversationView } from '@/features/conversation'
import { BackIcon, Button } from '@/components/ui'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import {
  TableErrorScreen,
  TableLoadingScreen,
  TableMissingScreen,
} from './TableStatus'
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
  const [removed, setRemoved] = useState<{ tableId: string; bot: Bot } | null>(null)
  const removedBot = removed && removed.tableId === tableId ? removed.bot : null
  const [summaryOpen, setSummaryOpen] = useState(false)
  const panelRef = useRef<BotPanelHandle>(null)

  const requestPanel = (next: BotPanelState) => {
    if (panelRef.current) {
      panelRef.current.requestPanel(next)
      return
    }
    setPanel(next)
  }

  useEffect(() => {
    clearActionError()
    if (tableId) {
      void loadTable(tableId)
    }
  }, [clearActionError, loadTable, tableId])

  useEffect(() => {
    if (!removedBot) {
      return
    }
    const timer = window.setTimeout(() => setRemoved(null), REMOVE_UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [removedBot])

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

  if (!load || load.status === 'loading') {
    return <TableLoadingScreen />
  }

  if (load.status === 'error') {
    return <TableErrorScreen onRetry={() => void loadTable(tableId)} />
  }

  if (load.status === 'missing') {
    return <TableMissingScreen firstTable={firstTableForList(tables)} />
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
      <main className="mx-auto flex min-h-dvh w-full min-w-0 max-w-3xl flex-1 flex-col px-4 py-4 md:px-5 md:py-6">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 md:flex md:items-start md:justify-between">
          <Link
            to="/tables"
            aria-label="Back to tables"
            className="inline-flex min-h-tap min-w-tap items-center justify-center md:hidden"
          >
            <BackIcon />
          </Link>
          <div className="min-w-0">
            <h1 className="text-center text-[17px] font-semibold leading-tight md:text-left md:font-display md:text-title md:font-medium">
              {table.title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              aria-label={atLimit ? 'Add a bot' : '+ Add a bot'}
              aria-disabled={atLimit}
              aria-describedby={atLimit ? limitReasonId : undefined}
              onClick={() => {
                if (!atLimit) {
                  requestPanel({ kind: 'add' })
                }
              }}
            >
              <span className="md:hidden">{atLimit ? 'Add' : '+ Add'}</span>
              <span className="hidden md:inline">{atLimit ? 'Add a bot' : '+ Add a bot'}</span>
            </Button>
            <TableMenu tableId={table.id} title={table.title} />
          </div>
        </div>
        {joining ? (
          <p className="mt-1 text-center text-small text-muted md:text-left">
            Bots are joining
          </p>
        ) : table.awaitingScenario ? null : (
          <button
            type="button"
            className="mt-1 flex min-h-tap w-full items-center justify-center gap-1 text-small text-muted md:w-auto md:justify-start"
            onClick={() => setSummaryOpen((open) => !open)}
            aria-expanded={summaryOpen}
          >
            <span className="shrink-0">On the table</span>
            <b className="min-w-0 text-left font-medium text-ink">{table.summary.shortLine}</b>
            <span aria-hidden="true">{summaryOpen ? '▴' : '▾'}</span>
          </button>
        )}
        {summaryOpen && !table.awaitingScenario ? (
          <dl className="mt-2 grid gap-2 rounded-md border border-line bg-surface px-3 py-2 text-small">
            {table.summary.facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-3">
                <dt className="text-muted">{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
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
                requestPanel({ kind: 'replace', botId: menuBot.id })
                setMenuBot(null)
              }}
              onEdit={() => {
                requestPanel({ kind: 'edit', botId: menuBot.id })
                setMenuBot(null)
              }}
              onRemove={() => {
                void removeBot(table.id, menuBot.id)
                  .then(() => {
                    setRemoved({ tableId: table.id, bot: menuBot })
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
                onClick={() => requestPanel({ kind: 'add' })}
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
                  .then(() => setRemoved(null))
                  .catch(() => undefined)
              }}
            >
              Undo
            </button>
          </div>
        ) : null}
      </main>
      <BotPanel
        ref={panelRef}
        table={table}
        bots={bots}
        tables={tables}
        panel={panel}
        onPanelChange={setPanel}
      />
    </div>
  )
}
