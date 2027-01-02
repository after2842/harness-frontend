import { useMemo, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { Button, IconButton, PlusIcon, SearchIcon } from '@/components/ui'
import { AppearanceMenu } from '@/app/AppearanceMenu'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import {
  botsForIds,
  filterTables,
  formatTableTime,
  sortTablesForList,
} from '../model/tables'
import { BotCluster } from './BotCluster'

type TablesListProps = {
  brand?: ReactNode
}

export function TablesList({ brand }: TablesListProps) {
  const tables = useRoundtableStore((state) => state.tables)
  const bots = useRoundtableStore((state) => state.bots)
  const catalogError = useRoundtableStore((state) => state.catalogError)
  const loadCatalog = useRoundtableStore((state) => state.loadCatalog)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const visible = useMemo(() => filterTables(tables, query), [query, tables])
  const { waiting, rest } = sortTablesForList(visible)
  const searching = query.trim().length > 0

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-line px-3 py-5">
      <div className="mb-3 flex items-center justify-between px-3">
        {brand ? <div className="hidden pane:block">{brand}</div> : null}
        <h1 className="font-display text-[36px] pane:hidden">Tables</h1>
        <div className="flex items-center gap-1">
          <IconButton
            label={searchOpen ? 'Close search' : 'Search tables'}
            onClick={() => {
              setSearchOpen((open) => !open)
              if (searchOpen) {
                setQuery('')
              }
            }}
          >
            <SearchIcon />
          </IconButton>
          <AppearanceMenu />
        </div>
      </div>
      {searchOpen || searching ? (
        <label className="mb-2 block px-2">
          <span className="sr-only">Search tables</span>
          <input
            type="search"
            value={query}
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setQuery('')
                setSearchOpen(false)
              }
            }}
            placeholder="Search tables"
            className="min-h-tap w-full rounded-full border border-line-strong bg-surface px-4 text-small outline-none placeholder:text-muted hover:border-muted focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--ink)]"
          />
        </label>
      ) : null}
      <nav className="min-h-0 flex-1 overflow-auto px-2" aria-label="Tables">
        {catalogError ? (
          <div className="px-3 pt-8 text-center">
            <p className="font-display text-title">We couldn’t load your tables</p>
            <p className="mt-2 text-small text-muted">{catalogError}</p>
            <Button className="mt-5" onClick={() => void loadCatalog()}>
              Try again
            </Button>
          </div>
        ) : null}
        {!catalogError && searching && visible.length === 0 ? (
          <div className="flex flex-col items-center px-3 pt-10 text-center">
            <p className="font-display text-title">No tables found</p>
            <p className="mt-2 text-small text-muted">
              Nothing matches “{query.trim()}”. Try another word.
            </p>
            <Button className="mt-5" onClick={() => setQuery('')}>
              Clear search
            </Button>
          </div>
        ) : null}
        {waiting.length > 0 ? (
          <section>
            <p className="flex items-center gap-2 px-1 pt-2 pb-2 text-meta font-bold">
              <span className="inline-block size-2.5 rounded-full bg-accent" />
              Your call
            </p>
            {waiting.map((table) => (
              <NavLink
                key={table.id}
                to={`/tables/${table.id}`}
                className={({ isActive }) =>
                  `mb-2 flex items-center gap-3 rounded-md bg-accent-soft px-4 py-3.5 transition-colors duration-120 ease-soft hover:bg-accent-soft-hover active:bg-accent-soft-pressed focus-visible:-outline-offset-2 ${isActive ? 'bg-accent-soft-hover' : ''}`
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-meta text-accent-soft-muted">
                    {table.title}
                  </span>
                  <span className="mt-0.5 block font-bold leading-snug">
                    {table.waitingDecisionQuestion}
                  </span>
                </span>
              </NavLink>
            ))}
          </section>
        ) : null}
        {rest.length > 0 ? (
          <p className="px-1 pt-5 pb-2 text-meta font-bold text-muted">
            {waiting.length > 0 ? 'Other tables' : 'Tables'}
          </p>
        ) : null}
        {rest.map((table) => {
          const seated = botsForIds(table.botIds, bots)
          return (
            <NavLink
              key={table.id}
              to={`/tables/${table.id}`}
              className={({ isActive }) =>
                `flex items-center gap-3.5 rounded-md px-2 py-3 transition-colors duration-120 ease-soft hover:bg-fill active:bg-fill-hover focus-visible:-outline-offset-2 ${isActive ? 'bg-fill' : ''}`
              }
            >
              <BotCluster bots={seated} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="truncate font-medium">{table.title}</b>
                  <span className="shrink-0 text-meta text-muted">
                    {formatTableTime(table.updatedAt)}
                  </span>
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
        <Link
          to="/tables/new"
          className="inline-flex min-h-tap w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent bg-ink px-5 text-small font-medium text-on-ink transition-colors duration-120 ease-soft hover:bg-ink-hover active:bg-ink-pressed pane:border-line-strong pane:bg-transparent pane:text-ink pane:hover:border-muted pane:hover:bg-fill pane:active:border-ink pane:active:bg-fill-hover"
        >
          <PlusIcon size={16} />
          New table
        </Link>
      </div>
    </aside>
  )
}
