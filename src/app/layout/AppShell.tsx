import { Navigate, Outlet, useLocation } from 'react-router'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { TablesList } from '@/features/tables'
import { Brand } from './Brand'

export function AppShell() {
  const location = useLocation()
  const tables = useRoundtableStore((state) => state.tables)
  const catalogLoading = useRoundtableStore((state) => state.catalogLoading)
  const isTablesIndex = location.pathname === '/tables'
  const isConversation =
    location.pathname.startsWith('/tables/') && location.pathname !== '/tables/new'

  if (!catalogLoading && tables.length === 0) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="grid h-dvh min-h-0 overflow-hidden pane:grid-cols-[var(--sidebar-width)_1fr]">
      <div className={isTablesIndex ? 'block min-h-0' : 'hidden min-h-0 pane:block'}>
        <TablesList brand={<Brand />} />
      </div>
      <div
        className={
          isTablesIndex
            ? 'hidden min-h-0 min-w-0 pane:block'
            : isConversation
              ? 'block min-h-0 min-w-0 overflow-hidden'
              : 'block min-h-0 min-w-0 overflow-auto'
        }
      >
        <Outlet />
      </div>
    </div>
  )
}
