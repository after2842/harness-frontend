import { Outlet, useLocation } from 'react-router'
import { Sidebar } from './Sidebar'

export function AppShell() {
  const location = useLocation()
  const isTablesIndex = location.pathname === '/tables'

  return (
    <div className="grid min-h-dvh md:grid-cols-[var(--sidebar-width)_1fr]">
      <div className={isTablesIndex ? 'block' : 'hidden md:block'}>
        <Sidebar />
      </div>
      <div className={isTablesIndex ? 'hidden md:block' : 'block'}>
        <Outlet />
      </div>
    </div>
  )
}
