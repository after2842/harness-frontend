import { Outlet, useLocation } from 'react-router'
import { TablesList } from '@/features/tables'
import { Brand } from './Brand'

export function AppShell() {
  const location = useLocation()
  const isTablesIndex = location.pathname === '/tables'

  return (
    <div className="grid min-h-dvh md:grid-cols-[var(--sidebar-width)_1fr]">
      <div className={isTablesIndex ? 'block' : 'hidden md:block'}>
        <TablesList brand={<Brand />} />
      </div>
      <div className={isTablesIndex ? 'hidden min-w-0 md:block' : 'block min-w-0'}>
        <Outlet />
      </div>
    </div>
  )
}
