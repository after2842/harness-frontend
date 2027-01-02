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
import {
  botsForIds,
  botsForTable,
  firstTableForList,
  TableMenu,
} from '@/features/tables'
import {
  ConversationView,
  isAwaitingScenario,
  useConversation,
} from '@/features/conversation'
import { BackIcon, Button, DownIcon, PlusIcon } from '@/components/ui'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { TableErrorScreen, TableLoadingScreen, TableMissingScreen } from './TableStatus'
import type { Bot } from '@/services/types'

export function TablePage() {
  const { tableId } = useParams()
  const conversation = useConversation(tableId)
  const addBot = useRoundtableStore((state) => state.addBot)
  const removeBot = useRoundtableStore((state) => state.removeBot)

  const [menuBot, setMenuBot] = useState<Bot | null>(null)
  const [panel, setPanel] = useState<BotPanelState>(CLOSED_PANEL)
  const [removed, setRemoved] = useState<{ tableId: string; bot: Bot } | null>(null)
  const removedBot = removed && removed.tableId === tableId ? removed.bot : null
  const [summaryOpen, setSummaryOpen] = useState(false)
  const panelRef = useRef<BotPanelHandle>(null)
  const panelOpenerRef = useRef<HTMLElement | null>(null)
  const seatTriggerRef = useRef<HTMLButtonElement | null>(null)
  const panelWasOpen = useRef(false)

  const requestPanel = (next: BotPanelState, opener?: HTMLElement | null) => {
    if (next.kind !== 'closed' && opener) {
      panelOpenerRef.current = opener
    }
    if (panelRef.current) {
      panelRef.current.requestPanel(next)
      return
    }
    setPanel(next)
  }

  const handlePanelChange = (next: BotPanelState) => {
    setPanel(next)
  }

  useEffect(() => {
    if (!removedBot) {
      return
    }
    const timer = window.setTimeout(() => setRemoved(null), REMOVE_UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [removedBot])

  useEffect(() => {
    if (panel.kind !== 'closed') {
      panelWasOpen.current = true
      return
    }
    if (!panelWasOpen.current) {
      return
    }
    panelWasOpen.current = false
    const opener = panelOpenerRef.current
    if (opener?.isConnected) {
      opener.focus()
    }
  }, [panel.kind])

  if (!tableId) {
    return null
  }

  const load = conversation.load
  if (!load || load.status === 'loading') {
    return <TableLoadingScreen />
  }

  if (load.status === 'error') {
    return <TableErrorScreen onRetry={() => void conversation.loadTable(tableId)} />
  }

  if (load.status === 'missing') {
    return <TableMissingScreen firstTable={firstTableForList(conversation.tables)} />
  }

  const table = load.table
  const seated = botsForTable(table, conversation.bots)
  const joiningBots = botsForIds(
    table.conversation.pendingTurns
      .filter((turn) => turn.kind === 'join')
      .map((turn) => turn.botId),
    conversation.bots,
  )
  const atLimit = seated.length >= MAX_BOTS_PER_TABLE
  const limitReasonId = 'bot-limit-reason'
  const joining =
    table.conversation.phase === 'joining' || !table.conversation.botsArrived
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
  const awaitingScenario = isAwaitingScenario(table.conversation)
  const showQuiet = seated.length === 0 && joiningBots.length === 0

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden">
      <main className="mx-auto flex h-full min-h-0 w-full min-w-0 max-w-3xl flex-1 flex-col px-3 py-4 pane:px-5 pane:py-6">
        <div className="grid grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-2 pane:flex pane:items-start pane:justify-between pane:gap-2">
          <Link
            to="/tables"
            aria-label="Back to tables"
            className="inline-flex min-h-tap min-w-tap shrink-0 items-center justify-center justify-self-start pane:hidden"
          >
            <BackIcon />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-center font-display text-[17px] font-medium leading-tight pane:text-left pane:text-title">
              {table.title}
            </h1>
          </div>
          <div className="flex items-center justify-self-end gap-2">
            <Button
              aria-label="Add a bot"
              aria-disabled={atLimit}
              aria-describedby={atLimit ? limitReasonId : undefined}
              className="shrink-0 px-1 pane:px-5"
              onClick={(event) => {
                if (!atLimit) {
                  requestPanel({ kind: 'add' }, event.currentTarget)
                }
              }}
            >
              <PlusIcon size={16} />
              <span className="pane:hidden">Add</span>
              <span className="hidden pane:inline">Add a bot</span>
            </Button>
            <TableMenu tableId={table.id} title={table.title} />
          </div>
        </div>
        {joining ? (
          <p className="mt-1 text-center text-small text-muted pane:text-left">
            Bots are joining
          </p>
        ) : awaitingScenario ? null : (
          <button
            type="button"
            className="mt-1 flex min-h-tap w-full items-center justify-center gap-1 text-small text-muted pane:justify-start"
            onClick={() => setSummaryOpen((open) => !open)}
            aria-expanded={summaryOpen}
          >
            <span className="shrink-0">On the table</span>
            <b className="min-w-0 text-left font-medium text-ink">
              {table.summary.shortLine}
            </b>
            <span aria-hidden="true" className={summaryOpen ? 'rotate-180' : undefined}>
              <DownIcon size={16} />
            </span>
          </button>
        )}
        {summaryOpen && !awaitingScenario ? (
          <dl className="mt-2 grid w-full gap-2 rounded-md border border-line bg-surface px-3 py-2 text-small">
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
        {conversation.actionError ? (
          <p className="mt-3 text-small" role="alert">
            {conversation.actionError}{' '}
            <button
              type="button"
              className="underline"
              onClick={conversation.clearActionError}
            >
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
            onSelect={(bot, trigger) => {
              seatTriggerRef.current = trigger
              setMenuBot(bot)
            }}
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
                conversation.onAskOnly(menuBot.id)
                setMenuBot(null)
              }}
              onReplace={() => {
                requestPanel(
                  { kind: 'replace', botId: menuBot.id },
                  seatTriggerRef.current,
                )
                setMenuBot(null)
              }}
              onEdit={() => {
                requestPanel(
                  { kind: 'edit', botId: menuBot.id },
                  seatTriggerRef.current,
                )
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
        <ConversationView
          key={table.id}
          table={table}
          bots={conversation.bots}
          onSend={conversation.onSend}
          onStop={conversation.onStop}
          onResume={conversation.onResume}
          onChoose={conversation.onChoose}
          onCustom={conversation.onCustom}
          onUndo={conversation.onUndo}
          onPauseUndo={conversation.onPauseUndo}
          onResumeUndo={conversation.onResumeUndo}
          onClearAskOnly={conversation.onClearAskOnly}
        />
        {showQuiet ? (
          <section className="mt-6 text-center">
            <p className="text-muted">No bots left at this table.</p>
            <Button
              className="mt-5"
              variant="primary"
              onClick={(event) => requestPanel({ kind: 'add' }, event.currentTarget)}
            >
              Add a bot
            </Button>
          </section>
        ) : null}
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
        bots={conversation.bots}
        tables={conversation.tables}
        panel={panel}
        onPanelChange={handlePanelChange}
      />
    </div>
  )
}
