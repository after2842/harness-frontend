import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Dialog, IconButton, Menu, MoreIcon, TextField } from '@/components/ui'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { TABLE_TITLE_MAX_LENGTH } from '../model/constants'
import { normalizeTableTitle } from '../model/tables'

type TableMenuProps = {
  tableId: string
  title: string
}

export function TableMenu({ tableId, title }: TableMenuProps) {
  const navigate = useNavigate()
  const renameTable = useRoundtableStore((state) => state.renameTable)
  const deleteTable = useRoundtableStore((state) => state.deleteTable)
  const tables = useRoundtableStore((state) => state.tables)
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [draft, setDraft] = useState(title)
  const [error, setError] = useState<string | undefined>()

  const saveRename = async () => {
    const next = normalizeTableTitle(draft)
    if (!next) {
      setError('Use 1 to 40 characters.')
      return
    }
    await renameTable(tableId, next)
    setRenameOpen(false)
  }

  const confirmDelete = async () => {
    await deleteTable(tableId)
    setDeleteOpen(false)
    const remaining = tables.filter((table) => table.id !== tableId)
    void navigate(remaining.length === 0 ? '/' : '/tables')
  }

  return (
    <>
      <Menu
        label={title}
        trigger={
          <IconButton label="Table menu">
            <MoreIcon />
          </IconButton>
        }
        items={[
          {
            id: 'rename',
            label: 'Rename table',
            onSelect: () => {
              setDraft(title)
              setError(undefined)
              setRenameOpen(true)
            },
          },
          {
            id: 'delete',
            label: 'Delete table',
            tone: 'danger',
            onSelect: () => setDeleteOpen(true),
          },
        ]}
      />
      <Dialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        title="Rename table"
        footer={
          <>
            <Button onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void saveRename()}>
              Save
            </Button>
          </>
        }
      >
        <TextField
          label="Table name"
          value={draft}
          maxLength={TABLE_TITLE_MAX_LENGTH}
          error={error}
          onChange={(event) => {
            setDraft(event.target.value)
            setError(undefined)
          }}
        />
      </Dialog>
      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${title}”?`}
        description="This removes the conversation and everything on the table. Your bots stay in your collection. You can’t undo this."
        initialFocus="cancel"
        footer={
          <>
            <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void confirmDelete()}>
              Delete table
            </Button>
          </>
        }
      />
    </>
  )
}
