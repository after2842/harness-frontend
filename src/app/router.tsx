import { BrowserRouter, Route, Routes, useParams } from 'react-router'
import { AppShell } from './layout/AppShell'
import { FirstRunPage } from '@/pages/FirstRunPage'
import { NewTablePage } from '@/pages/NewTablePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { TablePage } from '@/pages/TablePage'
import { TablesPage } from '@/pages/TablesPage'

function TableRoute() {
  const { tableId } = useParams()
  return <TablePage key={tableId} />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<FirstRunPage />} />
      <Route element={<AppShell />}>
        <Route path="/tables" element={<TablesPage />} />
        <Route path="/tables/new" element={<NewTablePage />} />
        <Route path="/tables/:tableId" element={<TableRoute />} />
      </Route>
      <Route element={<AppShell />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
