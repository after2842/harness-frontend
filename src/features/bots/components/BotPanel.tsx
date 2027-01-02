import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Button, Dialog } from '@/components/ui'
import { tablesWhereBotSits } from '@/lib/tablesWhereBotSits'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { AddBotPanel } from './AddBotPanel'
import { BotForm, type BotFormHandle } from './BotForm'
import { nextAvailableLook } from '../model/looks'
import type { BotPanelState } from '../model/botPanel'
import type { Bot, Table, TableListItem } from '@/services/types'
import type { BotFormValues } from '../model/botFormSchema'

export type BotPanelHandle = {
  requestPanel: (panel: BotPanelState) => void
}

type BotPanelProps = {
  table: Table
  bots: Bot[]
  tables: TableListItem[]
  panel: BotPanelState
  onPanelChange: (panel: BotPanelState) => void
}

function samePanel(left: BotPanelState, right: BotPanelState): boolean {
  if (left.kind !== right.kind) {
    return false
  }
  if (left.kind === 'replace' && right.kind === 'replace') {
    return left.botId === right.botId
  }
  if (left.kind === 'edit' && right.kind === 'edit') {
    return left.botId === right.botId
  }
  if (left.kind === 'create' && right.kind === 'create') {
    return left.replaceBotId === right.replaceBotId
  }
  return true
}

export const BotPanel = forwardRef<BotPanelHandle, BotPanelProps>(function BotPanel(
  { table, bots, tables, panel, onPanelChange },
  ref,
) {
  const addBot = useRoundtableStore((state) => state.addBot)
  const replaceBot = useRoundtableStore((state) => state.replaceBot)
  const createBot = useRoundtableStore((state) => state.createBot)
  const editBot = useRoundtableStore((state) => state.editBot)
  const actionError = useRoundtableStore((state) => state.actionError)
  const clearActionError = useRoundtableStore((state) => state.clearActionError)
  const formRef = useRef<BotFormHandle>(null)
  const [unsavedOpen, setUnsavedOpen] = useState(false)
  const [pendingPanel, setPendingPanel] = useState<BotPanelState | null>(null)
  const pendingPanelRef = useRef<BotPanelState | null>(null)
  const usedLooks = bots.map((bot) => bot.look)
  const formOpen = panel.kind === 'create' || panel.kind === 'edit'

  const applyPanel = (next: BotPanelState) => {
    setUnsavedOpen(false)
    setPendingPanel(null)
    pendingPanelRef.current = null
    onPanelChange(next)
  }

  const requestPanel = (next: BotPanelState) => {
    if (formOpen && formRef.current?.isDirty() && !samePanel(panel, next)) {
      pendingPanelRef.current = next
      setPendingPanel(next)
      setUnsavedOpen(true)
      return
    }
    applyPanel(next)
  }

  const finishSave = () => {
    applyPanel(pendingPanelRef.current ?? { kind: 'closed' })
  }

  useImperativeHandle(ref, () => ({ requestPanel }))

  const closePanel = () => applyPanel({ kind: 'closed' })
  const requestClose = () => requestPanel({ kind: 'closed' })
  const requestCloseRef = useRef(requestClose)
  requestCloseRef.current = requestClose
  const unsavedOpenRef = useRef(unsavedOpen)
  unsavedOpenRef.current = unsavedOpen

  useEffect(() => {
    if (panel.kind === 'closed') {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || unsavedOpenRef.current) {
        return
      }
      event.preventDefault()
      requestCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel.kind])

  if (panel.kind === 'closed') {
    return null
  }

  const editingBot =
    panel.kind === 'edit' ? bots.find((bot) => bot.id === panel.botId) : undefined
  const replaceBotId =
    panel.kind === 'replace'
      ? panel.botId
      : panel.kind === 'create'
        ? panel.replaceBotId
        : null

  return (
    <>
      <aside className="fixed inset-0 z-30 w-screen overflow-y-auto border-l border-line bg-bg p-6 pane:static pane:w-panel">
        {actionError ? (
          <p className="mb-3 text-small" role="alert">
            {actionError}{' '}
            <button type="button" className="underline" onClick={clearActionError}>
              Dismiss
            </button>
          </p>
        ) : null}
        {panel.kind === 'add' || panel.kind === 'replace' ? (
          <AddBotPanel
            bots={bots}
            seatedBotIds={table.botIds}
            tables={tables}
            replaceBotId={replaceBotId}
            onAdd={(botId) => {
              const action = replaceBotId
                ? replaceBot(table.id, replaceBotId, botId)
                : addBot(table.id, botId)
              void action.then(() => closePanel()).catch(() => undefined)
            }}
            onCreate={() =>
              requestPanel({ kind: 'create', replaceBotId: replaceBotId })
            }
            onClose={closePanel}
          />
        ) : null}
        {panel.kind === 'create' ? (
          <BotForm
            key="create"
            ref={formRef}
            title="New bot"
            mode="create"
            defaultValues={{
              job: '',
              name: '',
              personality: 'Warm',
              look: nextAvailableLook(usedLooks),
            }}
            usedLooks={usedLooks}
            onSubmit={async (values: BotFormValues) => {
              await createBot(values, table.id, replaceBotId ?? undefined)
              finishSave()
            }}
            onClose={requestClose}
          />
        ) : null}
        {panel.kind === 'edit' && editingBot ? (
          <BotForm
            key={editingBot.id}
            ref={formRef}
            title={`Edit ${editingBot.name}`}
            mode="edit"
            defaultValues={{
              job: editingBot.job,
              name: editingBot.name,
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
              await editBot(editingBot.id, {
                ...values,
                role: editingBot.role,
              })
              finishSave()
            }}
            onClose={requestClose}
          />
        ) : null}
      </aside>
      <Dialog
        open={unsavedOpen}
        onOpenChange={(open) => {
          if (!open) {
            setUnsavedOpen(false)
            setPendingPanel(null)
            pendingPanelRef.current = null
          }
        }}
        title={editingBot ? `Save changes to ${editingBot.name}?` : 'Save this bot?'}
        description="You edited this bot and haven’t saved."
        footer={
          <>
            <Button
              onClick={() => {
                setUnsavedOpen(false)
                setPendingPanel(null)
                pendingPanelRef.current = null
              }}
            >
              Keep editing
            </Button>
            <Button onClick={() => applyPanel(pendingPanel ?? { kind: 'closed' })}>
              Discard
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                void formRef.current?.submit().then((saved) => {
                  setUnsavedOpen(false)
                  if (!saved) {
                    setPendingPanel(null)
                    pendingPanelRef.current = null
                  }
                })
              }}
            >
              Save
            </Button>
          </>
        }
      />
    </>
  )
})
