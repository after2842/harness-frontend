import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Dialog, IconButton, Menu, MoreIcon, TextField } from '@/components/ui'
import { saveThemePreference } from '@/app/theme'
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
  const cancelDeleteRef = useRef<HTMLButtonElement>(null)

  const saveRename = async () => {
    const next = normalizeTableTitle(draft)
    if (!next) {
      setError('Use 1 to 40 characters.')
      return
    }
    try {
      await renameTable(tableId, next)
      setRenameOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not rename this table.')
    }
  }

  const confirmDelete = async () => {
    try {
      await deleteTable(tableId)
      setDeleteOpen(false)
      const remaining = tables.filter((table) => table.id !== tableId)
      void navigate(remaining.length === 0 ? '/' : '/tables')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete this table.')
    }
  }

  return (
    <>
      <Menu
        label={title}
        trigger={
          <IconButton label="Table menu" className="shrink-0">
            <MoreIcon />
          </IconButton>
        }
        items={[
          {
            id: 'theme-light',
            label: 'Theme: Light',
            onSelect: () => saveThemePreference('light'),
          },
          {
            id: 'theme-dark',
            label: 'Theme: Dark',
            onSelect: () => saveThemePreference('dark'),
          },
          {
            id: 'theme-system',
            label: 'Theme: System',
            onSelect: () => saveThemePreference('system'),
          },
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
            <Button variant="primary" type="submit" form="rename-table-form">
              Save
            </Button>
          </>
        }
      >
        <form
          id="rename-table-form"
          onSubmit={(event) => {
            event.preventDefault()
            void saveRename()
          }}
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
        </form>
      </Dialog>
      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${title}”?`}
        description="This removes the conversation and everything on the table. Your bots stay in your collection. You can’t undo this."
        initialFocusRef={cancelDeleteRef}
        footer={
          <>
            <Button ref={cancelDeleteRef} onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void confirmDelete()}>
              Delete table
            </Button>
          </>
        }
      >
        {error ? (
          <p className="text-small" role="alert">
            {error}
          </p>
        ) : null}
      </Dialog>
    </>
  )
}
