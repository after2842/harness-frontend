import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  AddBotPanel,
  BotForm,
  BotMenu,
  MAX_BOTS_PER_TABLE,
  nextAvailableLook,
  SeatRow,
  type BotFormValues,
} from '@/features/bots'
import { botsForTable, TableMenu, tablesWhereBotSits } from '@/features/tables'
import { Button, Dialog } from '@/components/ui'
import { useRoundtableStore } from '@/app/store'
import type { Bot } from '@/services/types'

type PanelMode = 'add' | 'replace' | 'create' | 'edit' | null

export function TablePage() {
  const { tableId } = useParams()
  const loadTable = useRoundtableStore((state) => state.loadTable)
  const tables = useRoundtableStore((state) => state.tables)
  const bots = useRoundtableStore((state) => state.bots)
  const addBot = useRoundtableStore((state) => state.addBot)
  const replaceBot = useRoundtableStore((state) => state.replaceBot)
  const removeBot = useRoundtableStore((state) => state.removeBot)
  const createBot = useRoundtableStore((state) => state.createBot)
  const editBot = useRoundtableStore((state) => state.editBot)
  const askOnlyBot = useRoundtableStore((state) => state.askOnlyBot)
  const load = useRoundtableStore((state) =>
    tableId ? state.tableLoads[tableId] : undefined,
  )

  const [menuBot, setMenuBot] = useState<Bot | null>(null)
  const [panel, setPanel] = useState<PanelMode>(null)
  const [replaceBotId, setReplaceBotId] = useState<string | null>(null)
  const [editingBot, setEditingBot] = useState<Bot | null>(null)
  const [removedBot, setRemovedBot] = useState<Bot | null>(null)
  const [unsavedOpen, setUnsavedOpen] = useState(false)
  const [pendingClose, setPendingClose] = useState(false)

  useEffect(() => {
    if (tableId) {
      void loadTable(tableId)
    }
  }, [loadTable, tableId])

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
  const usedLooks = seated.map((bot) => bot.look)

  const closePanel = () => {
    setPanel(null)
    setReplaceBotId(null)
    setEditingBot(null)
    setPendingClose(false)
    setUnsavedOpen(false)
  }

  return (
    <div className="flex min-h-dvh">
      <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-1 flex-col px-5 py-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to="/tables"
              className="mb-2 inline-flex min-h-tap items-center text-small md:hidden"
            >
              Back to tables
            </Link>
            <h1 className="truncate font-display text-title">{table.title}</h1>
            <p className="mt-1 text-small text-muted">
              On the table{' '}
              <b className="font-medium text-ink">{table.summary.shortLine}</b>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => {
                setPanel('add')
                setReplaceBotId(null)
              }}
            >
              {seated.length >= MAX_BOTS_PER_TABLE ? 'Add a bot' : '+ Add a bot'}
            </Button>
            <TableMenu tableId={table.id} title={table.title} />
          </div>
        </div>
        <div className="relative">
          <SeatRow
            bots={seated}
            selectedBotId={menuBot?.id}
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
                void askOnlyBot(table.id, menuBot.id)
                setMenuBot(null)
              }}
              onReplace={() => {
                setReplaceBotId(menuBot.id)
                setPanel('replace')
                setMenuBot(null)
              }}
              onEdit={() => {
                setEditingBot(menuBot)
                setPanel('edit')
                setMenuBot(null)
              }}
              onRemove={() => {
                void removeBot(table.id, menuBot.id).then(() => {
                  setRemovedBot(menuBot)
                  setMenuBot(null)
                })
              }}
            />
          ) : null}
        </div>
        {seated.length === 0 ? (
          <section className="mt-10 text-center">
            <h2 className="font-display text-title">It’s quiet in here</h2>
            <p className="mt-2 text-muted">
              Add a bot to pick the conversation back up.
            </p>
            <Button className="mt-5" variant="primary" onClick={() => setPanel('add')}>
              Add a bot
            </Button>
          </section>
        ) : (
          <p className="mt-6 text-muted">{table.prompt}</p>
        )}
        {removedBot ? (
          <div className="mt-auto mb-4 flex items-center justify-between rounded-md bg-ink px-4 py-3 text-on-ink">
            <span>Removed {removedBot.name}</span>
            <button
              type="button"
              className="min-h-tap px-3 font-medium text-accent underline"
              onClick={() => {
                void addBot(table.id, removedBot.id).then(() => setRemovedBot(null))
              }}
            >
              Undo
            </button>
          </div>
        ) : null}
      </main>
      {panel ? (
        <aside className="fixed inset-0 z-30 w-screen border-l border-line bg-bg p-6 md:static md:w-panel">
          {panel === 'add' || panel === 'replace' ? (
            <AddBotPanel
              bots={bots}
              seatedBotIds={table.botIds}
              tables={tables}
              replaceBotId={replaceBotId}
              onAdd={(botId) => {
                const action = replaceBotId
                  ? replaceBot(table.id, replaceBotId, botId)
                  : addBot(table.id, botId)
                void action.then(() => closePanel())
              }}
              onCreate={() => setPanel('create')}
              onClose={closePanel}
            />
          ) : null}
          {panel === 'create' ? (
            <BotForm
              title="New bot"
              submitLabel="Add Nell to the table"
              defaultValues={{
                job: '',
                name: 'Nell',
                role: 'Support lead',
                personality: 'Warm',
                look: nextAvailableLook(usedLooks),
              }}
              usedLooks={usedLooks}
              onSubmit={async (values: BotFormValues) => {
                await createBot(values, table.id)
                closePanel()
              }}
              onClose={() => {
                setPendingClose(true)
                setUnsavedOpen(true)
              }}
            />
          ) : null}
          {panel === 'edit' && editingBot ? (
            <BotForm
              title={`Edit ${editingBot.name}`}
              submitLabel="Save changes"
              defaultValues={{
                job: editingBot.job,
                name: editingBot.name,
                role: editingBot.role,
                personality: editingBot.personality,
                look: editingBot.look,
              }}
              usedLooks={usedLooks.filter(
                (look) =>
                  look.shape !== editingBot.look.shape ||
                  look.outlined !== editingBot.look.outlined,
              )}
              appliesToTables={tablesWhereBotSits(tables, editingBot.id).map(
                (item) => item.title,
              )}
              onSubmit={async (values) => {
                await editBot(editingBot.id, values)
                closePanel()
              }}
              onClose={() => {
                setPendingClose(true)
                setUnsavedOpen(true)
              }}
            />
          ) : null}
        </aside>
      ) : null}
      <Dialog
        open={unsavedOpen}
        onOpenChange={(open) => {
          if (!open) {
            setUnsavedOpen(false)
            setPendingClose(false)
          }
        }}
        title={editingBot ? `Save changes to ${editingBot.name}?` : 'Save this bot?'}
        description="You edited this bot and haven’t saved."
        footer={
          <>
            <Button
              onClick={() => {
                setUnsavedOpen(false)
                setPendingClose(false)
              }}
            >
              Keep editing
            </Button>
            <Button
              onClick={() => {
                closePanel()
              }}
            >
              Discard
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setUnsavedOpen(false)
              }}
            >
              Save
            </Button>
          </>
        }
      />
      {pendingClose ? null : null}
    </div>
  )
}
