import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { Brand } from '@/app/layout/Brand'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { PromptComposer } from '@/features/tables'

export function FirstRunPage() {
  const navigate = useNavigate()
  const tables = useRoundtableStore((state) => state.tables)
  const catalogLoading = useRoundtableStore((state) => state.catalogLoading)
  const createTable = useRoundtableStore((state) => state.createTable)

  useEffect(() => {
    if (!catalogLoading && tables.length > 0) {
      void navigate('/tables', { replace: true })
    }
  }, [catalogLoading, navigate, tables.length])

  if (catalogLoading || tables.length > 0) {
    return <main className="min-h-dvh bg-bg" />
  }

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <header className="flex items-center justify-between px-6 py-4">
        <Brand />
      </header>
      <PromptComposer
        heading="What do you need help with?"
        onSubmit={async (prompt) => {
          const table = await createTable(prompt)
          void navigate(`/tables/${table.id}`)
        }}
      />
    </main>
  )
}
