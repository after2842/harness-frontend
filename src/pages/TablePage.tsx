import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { BotAvatar } from '@/features/bots'
import { botsForTable } from '@/features/tables'
import { useRoundtableService } from '@/app/serviceContext'
import { useRoundtableStore } from '@/app/store'

export function TablePage() {
  const { tableId } = useParams()
  const service = useRoundtableService()
  const loadTable = useRoundtableStore((state) => state.loadTable)
  const table = useRoundtableStore((state) => state.currentTable)
  const bots = useRoundtableStore((state) => state.bots)
  const loading = useRoundtableStore((state) => state.loading)

  useEffect(() => {
    if (tableId) {
      void loadTable(service, tableId)
    }
  }, [loadTable, service, tableId])

  if (loading && !table) {
    return <main className="px-6 py-8 text-muted">Loading table…</main>
  }

  if (!table || table.id !== tableId) {
    return (
      <main className="px-6 py-8">
        <h1 className="font-display text-title">Table not found</h1>
        <Link to="/tables" className="mt-4 inline-flex min-h-tap items-center">
          Back to tables
        </Link>
      </main>
    )
  }

  const seated = botsForTable(table, bots)
  const decision = table.conversation.decision

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-6">
      <Link
        to="/tables"
        className="mb-4 inline-flex min-h-tap items-center text-small md:hidden"
      >
        Back to tables
      </Link>
      <h1 className="font-display text-title">{table.title}</h1>
      <p className="mt-1 text-small text-muted">
        On the table <b className="font-medium text-ink">{table.summary.shortLine}</b>
      </p>
      <ul className="mt-6 flex flex-wrap gap-4">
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
      {decision?.status === 'open' ? (
        <section className="mt-8">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-small font-bold">
            Your call
          </p>
          <h2 className="font-display text-title">{decision.question}</h2>
        </section>
      ) : null}
    </main>
  )
}
