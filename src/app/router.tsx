import { BrowserRouter, Route, Routes } from 'react-router'
import { AppShell } from './layout/AppShell'
import { FirstRunPage } from '@/pages/FirstRunPage'
import { NewTablePage } from '@/pages/NewTablePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { TablePage } from '@/pages/TablePage'
import { TablesPage } from '@/pages/TablesPage'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<FirstRunPage />} />
        <Route element={<AppShell />}>
          <Route path="/tables" element={<TablesPage />} />
          <Route path="/tables/new" element={<NewTablePage />} />
          <Route path="/tables/:tableId" element={<TablePage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
