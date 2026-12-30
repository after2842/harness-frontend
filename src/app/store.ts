import { create } from 'zustand'
import type { Bot, RoundtableService, Table, TableListItem } from '@/services'

type TableLoadState = {
  table: Table | null
  loading: boolean
  error: string | null
  missing: boolean
}

type RoundtableStore = {
  service: RoundtableService | null
  tables: TableListItem[]
  bots: Bot[]
  catalogLoading: boolean
  catalogError: string | null
  tableLoads: Record<string, TableLoadState>
  currentTableId: string | null
  bindService: (service: RoundtableService) => void
  loadCatalog: () => Promise<void>
  loadTable: (tableId: string) => Promise<void>
  createTable: (prompt: string) => Promise<Table>
  renameTable: (tableId: string, title: string) => Promise<Table>
  deleteTable: (tableId: string) => Promise<void>
  refreshTable: (tableId: string) => Promise<void>
}

const emptyLoad = (): TableLoadState => ({
  table: null,
  loading: false,
  error: null,
  missing: false,
})

export const useRoundtableStore = create<RoundtableStore>((set, get) => ({
  service: null,
  tables: [],
  bots: [],
  catalogLoading: false,
  catalogError: null,
  tableLoads: {},
  currentTableId: null,

  bindService(service) {
    set({ service })
  },

  async loadCatalog() {
    const service = get().service
    if (!service) {
      return
    }
    set({ catalogLoading: true, catalogError: null })
    try {
      const [tables, bots] = await Promise.all([
        service.listTables(),
        service.listBots(),
      ])
      set({ tables, bots, catalogLoading: false })
    } catch (error) {
      set({
        catalogLoading: false,
        catalogError: error instanceof Error ? error.message : 'Could not load tables',
      })
    }
  },

  async loadTable(tableId) {
    const service = get().service
    if (!service) {
      set({
        currentTableId: tableId,
        tableLoads: {
          ...get().tableLoads,
          [tableId]: { ...emptyLoad(), loading: true },
        },
      })
      return
    }
    const requestId = tableId
    set({
      currentTableId: tableId,
      tableLoads: {
        ...get().tableLoads,
        [tableId]: { ...emptyLoad(), loading: true },
      },
    })
    try {
      const table = await service.getTable(tableId)
      if (get().currentTableId !== requestId) {
        return
      }
      set({
        tableLoads: {
          ...get().tableLoads,
          [tableId]: {
            table,
            loading: false,
            error: null,
            missing: table === null,
          },
        },
      })
    } catch (error) {
      if (get().currentTableId !== requestId) {
        return
      }
      set({
        tableLoads: {
          ...get().tableLoads,
          [tableId]: {
            table: null,
            loading: false,
            error: error instanceof Error ? error.message : 'Could not load this table',
            missing: false,
          },
        },
      })
    }
  },

  async createTable(prompt) {
    const service = get().service
    if (!service) {
      throw new Error('Roundtable service is not ready')
    }
    const table = await service.createTable({ prompt })
    const tables = await service.listTables()
    set({
      tables,
      currentTableId: table.id,
      tableLoads: {
        ...get().tableLoads,
        [table.id]: { table, loading: false, error: null, missing: false },
      },
    })
    return table
  },

  async renameTable(tableId, title) {
    const service = get().service
    if (!service) {
      throw new Error('Roundtable service is not ready')
    }
    const table = await service.renameTable(tableId, title)
    await get().loadCatalog()
    set({
      tableLoads: {
        ...get().tableLoads,
        [tableId]: { table, loading: false, error: null, missing: false },
      },
    })
    return table
  },

  async deleteTable(tableId) {
    const service = get().service
    if (!service) {
      throw new Error('Roundtable service is not ready')
    }
    await service.deleteTable(tableId)
    const nextLoads = { ...get().tableLoads }
    delete nextLoads[tableId]
    await get().loadCatalog()
    set({
      tableLoads: nextLoads,
      currentTableId: get().currentTableId === tableId ? null : get().currentTableId,
    })
  },

  async refreshTable(tableId) {
    await get().loadTable(tableId)
    await get().loadCatalog()
  },
}))

export function useCurrentTable(): TableLoadState {
  const tableId = useRoundtableStore((state) => state.currentTableId)
  const loads = useRoundtableStore((state) => state.tableLoads)
  if (!tableId) {
    return emptyLoad()
  }
  return loads[tableId] ?? emptyLoad()
}
