import { useState } from 'react'
import { NavLink } from 'react-router'
import { Button } from '@/components/ui'
import { BotAvatar } from '@/features/bots'
import { botsForIds, filterTables } from '@/features/tables'
import { useRoundtableStore } from '@/app/store'
import { Brand } from './Brand'

export function Sidebar() {
  const tables = useRoundtableStore((state) => state.tables)
  const bots = useRoundtableStore((state) => state.bots)
  const [query, setQuery] = useState('')
  const visible = filterTables(tables, query)
  const waiting = visible.filter((table) => table.waitingDecisionQuestion)
  const rest = visible.filter((table) => !table.waitingDecisionQuestion)

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-line px-3 py-5">
      <div className="mb-4 flex items-center justify-between px-3">
        <div className="hidden md:block">
          <Brand />
        </div>
        <h1 className="font-display text-[36px] md:hidden">Tables</h1>
      </div>
      <label className="mb-2 block px-2">
        <span className="sr-only">Search tables</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search tables"
          className="min-h-tap w-full rounded-full border border-line-strong bg-surface px-4 text-small"
        />
      </label>
      <nav className="min-h-0 flex-1 overflow-auto px-2" aria-label="Tables">
        {visible.length === 0 ? (
          <p className="px-1 pt-5 text-small text-muted">No tables found</p>
        ) : null}
        {waiting.length > 0 ? (
          <section>
            <p className="flex items-center gap-2 px-1 pt-2 pb-2 text-meta font-bold">
              <span className="inline-block size-2.5 rounded-full bg-ink shadow-[0_0_0_3px_var(--accent)]" />
              Your call
            </p>
            {waiting.map((table) => (
              <NavLink
                key={table.id}
                to={`/tables/${table.id}`}
                className="mb-2 flex items-center gap-3 rounded-md bg-accent-soft px-4 py-3.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-meta text-muted">{table.title}</span>
                  <span className="mt-0.5 block font-bold leading-snug">
                    {table.waitingDecisionQuestion}
                  </span>
                </span>
              </NavLink>
            ))}
          </section>
        ) : null}
        <p className="px-1 pt-5 pb-2 text-meta font-bold text-muted">
          {waiting.length > 0 ? 'Other tables' : 'All tables'}
        </p>
        {rest.map((table) => {
          const seated = botsForIds(table.botIds, bots)
          return (
            <NavLink
              key={table.id}
              to={`/tables/${table.id}`}
              className={({ isActive }) =>
                `flex items-center gap-3.5 rounded-md px-2 py-3 ${isActive ? 'bg-fill' : 'hover:bg-fill'}`
              }
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fill">
                {seated.slice(0, 3).map((bot) => (
                  <BotAvatar
                    key={bot.id}
                    look={bot.look}
                    personality={bot.personality}
                    size={seated.length > 1 ? 18 : 26}
                  />
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="font-medium">{table.title}</b>
                </span>
                <span className="block truncate text-small text-muted">
                  {table.lastPreview}
                </span>
              </span>
            </NavLink>
          )
        })}
      </nav>
      <div className="px-2 pt-3">
        <NavLink to="/tables/new" className="block">
          <Button className="w-full" variant="secondary">
            + New table
          </Button>
        </NavLink>
      </div>
    </aside>
  )
}
