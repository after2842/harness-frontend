import { Link, useNavigate } from 'react-router'
import { BackIcon } from '@/components/ui'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { PromptComposer } from '@/features/tables'

export function NewTablePage() {
  const navigate = useNavigate()
  const createTable = useRoundtableStore((state) => state.createTable)
  const actionError = useRoundtableStore((state) => state.actionError)

  return (
    <main className="flex min-h-full flex-col bg-bg">
      <header className="px-4 py-3">
        <Link
          to="/tables"
          className="inline-flex min-h-tap items-center gap-2 text-small font-medium"
        >
          <BackIcon />
          Back to tables
        </Link>
      </header>
      <PromptComposer
        heading="What do you need help with?"
        onSubmit={async (prompt) => {
          const table = await createTable(prompt)
          void navigate(`/tables/${table.id}`)
        }}
      />
      {actionError ? (
        <p className="px-6 pb-6 text-center text-small" role="alert">
          {actionError}
        </p>
      ) : null}
    </main>
  )
}
