import { useEffect } from 'react'
import { useRoundtableStore } from '@/app/useRoundtableStore'
import { firstTableForList } from '@/features/tables'
import { TableMissingScreen } from './TableStatus'

export function NotFoundPage() {
  const tables = useRoundtableStore((state) => state.tables)
  const loadCatalog = useRoundtableStore((state) => state.loadCatalog)

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  return <TableMissingScreen firstTable={firstTableForList(tables)} />
}
