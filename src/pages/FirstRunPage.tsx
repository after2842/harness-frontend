import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { ThemeSwitch } from '@/app/ThemeSwitch'
import { Brand } from '@/app/layout/Brand'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { PromptComposer } from '@/features/tables'

export function FirstRunPage() {
  const navigate = useNavigate()
  const tables = useRoundtableStore((state) => state.tables)
  const catalogLoading = useRoundtableStore((state) => state.catalogLoading)
  const catalogError = useRoundtableStore((state) => state.catalogError)
  const loadCatalog = useRoundtableStore((state) => state.loadCatalog)
  const createTable = useRoundtableStore((state) => state.createTable)
  const actionError = useRoundtableStore((state) => state.actionError)

  useEffect(() => {
    if (!catalogLoading && tables.length > 0) {
      void navigate('/tables', { replace: true })
    }
  }, [catalogLoading, navigate, tables.length])

  if (catalogError) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-title">We couldn’t load your tables</h1>
        <p className="mt-2 text-muted">{catalogError}</p>
        <button
          type="button"
          className="mt-6 min-h-tap rounded-full bg-ink px-5 text-on-ink"
          onClick={() => void loadCatalog()}
        >
          Try again
        </button>
      </main>
    )
  }

  if (catalogLoading || tables.length > 0) {
    return <main className="min-h-dvh bg-bg" />
  }

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <header className="flex items-center justify-between gap-3 px-6 py-4">
        <Brand />
        <ThemeSwitch />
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
