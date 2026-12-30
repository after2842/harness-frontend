import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { BotAvatar } from '@/features/bots'
import { botsForTable, TableMenu } from '@/features/tables'
import { Button } from '@/components/ui'
import { useRoundtableStore } from '@/app/store'

export function TablePage() {
  const { tableId } = useParams()
  const loadTable = useRoundtableStore((state) => state.loadTable)
  const tables = useRoundtableStore((state) => state.tables)
  const bots = useRoundtableStore((state) => state.bots)
  const load = useRoundtableStore((state) =>
    tableId ? state.tableLoads[tableId] : undefined,
  )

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
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4">
          <div className="h-8 w-48 rounded-md bg-skeleton" />
          <div className="h-4 w-64 rounded-md bg-skeleton" />
          <div className="mt-8 flex justify-center gap-8">
            <div className="size-12 rounded-full bg-skeleton" />
            <div className="size-12 rounded-full bg-skeleton" />
            <div className="size-12 rounded-full bg-skeleton" />
          </div>
          <p className="mt-auto text-center text-muted">Loading your table…</p>
        </div>
        <div className="mx-auto mt-4 flex h-14 w-full max-w-3xl items-center rounded-full border border-line bg-fill px-4 text-muted">
          Loading…
        </div>
      </main>
    )
  }

  if (load.error) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <BotAvatar
          look={{ shape: 'arch', outlined: true }}
          personality="Calm"
          size={48}
        />
        <h1 className="mt-6 font-display text-title">We couldn’t load this table</h1>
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
        <p className="mt-2 max-w-sm text-muted">
          It may have been deleted, or the link is wrong.
        </p>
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

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-6">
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
        <TableMenu tableId={table.id} title={table.title} />
      </div>
      <ul className="mt-6 flex flex-wrap justify-center gap-4">
        {seated.map((bot) => (
          <li
            key={bot.id}
            className="flex flex-col items-center gap-1 text-small font-medium"
          >
            <BotAvatar look={bot.look} personality={bot.personality} title={bot.name} />
            {bot.name}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-muted">{table.prompt}</p>
    </main>
  )
}
