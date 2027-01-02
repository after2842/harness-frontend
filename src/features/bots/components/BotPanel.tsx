import { useRef, useState } from 'react'
import { Button, Dialog } from '@/components/ui'
import { tablesWhereBotSits } from '@/features/tables/model/tables'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { AddBotPanel } from './AddBotPanel'
import { BotForm, type BotFormHandle } from './BotForm'
import { nextAvailableLook } from '../model/looks'
import type { BotPanelState } from '../model/botPanel'
import type { Bot, BotLook, Table, TableListItem } from '@/services/types'
import type { BotFormValues } from '../model/botFormSchema'

type BotPanelProps = {
  table: Table
  bots: Bot[]
  tables: TableListItem[]
  seatedLooks: BotLook[]
  panel: BotPanelState
  onPanelChange: (panel: BotPanelState) => void
}

export function BotPanel({
  table,
  bots,
  tables,
  seatedLooks,
  panel,
  onPanelChange,
}: BotPanelProps) {
  const addBot = useRoundtableStore((state) => state.addBot)
  const replaceBot = useRoundtableStore((state) => state.replaceBot)
  const createBot = useRoundtableStore((state) => state.createBot)
  const editBot = useRoundtableStore((state) => state.editBot)
  const formRef = useRef<BotFormHandle>(null)
  const [unsavedOpen, setUnsavedOpen] = useState(false)

  if (panel.kind === 'closed') {
    return null
  }

  const closePanel = () => {
    setUnsavedOpen(false)
    onPanelChange({ kind: 'closed' })
  }

  const requestClose = () => {
    if (
      (panel.kind === 'create' || panel.kind === 'edit') &&
      formRef.current?.isDirty()
    ) {
      setUnsavedOpen(true)
      return
    }
    closePanel()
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
      <aside className="fixed inset-0 z-30 w-screen border-l border-line bg-bg p-6 md:static md:w-panel">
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
              onPanelChange({ kind: 'create', replaceBotId: replaceBotId })
            }
            onClose={closePanel}
          />
        ) : null}
        {panel.kind === 'create' ? (
          <BotForm
            ref={formRef}
            title="New bot"
            mode="create"
            defaultValues={{
              job: '',
              name: '',
              role: '',
              personality: 'Warm',
              look: nextAvailableLook(seatedLooks),
            }}
            usedLooks={seatedLooks}
            onSubmit={async (values: BotFormValues) => {
              const bot = await createBot(values)
              if (replaceBotId) {
                await replaceBot(table.id, replaceBotId, bot.id)
              } else {
                await addBot(table.id, bot.id)
              }
              closePanel()
            }}
            onClose={requestClose}
          />
        ) : null}
        {panel.kind === 'edit' && editingBot ? (
          <BotForm
            ref={formRef}
            title={`Edit ${editingBot.name}`}
            mode="edit"
            defaultValues={{
              job: editingBot.job,
              name: editingBot.name,
              role: editingBot.role,
              personality: editingBot.personality,
              look: editingBot.look,
            }}
            usedLooks={seatedLooks.filter(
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
            onClose={requestClose}
          />
        ) : null}
      </aside>
      <Dialog
        open={unsavedOpen}
        onOpenChange={(open) => {
          if (!open) {
            setUnsavedOpen(false)
          }
        }}
        title={editingBot ? `Save changes to ${editingBot.name}?` : 'Save this bot?'}
        description="You edited this bot and haven’t saved."
        footer={
          <>
            <Button onClick={() => setUnsavedOpen(false)}>Keep editing</Button>
            <Button onClick={closePanel}>Discard</Button>
            <Button
              variant="primary"
              onClick={() => {
                void formRef.current?.submit().then((saved) => {
                  if (saved) {
                    setUnsavedOpen(false)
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
}
