import { create } from 'zustand'
import type { Bot, RoundtableService, Table, TableListItem } from '@/services'

type RoundtableStore = {
  tables: TableListItem[]
  bots: Bot[]
  currentTable: Table | null
  loading: boolean
  error: string | null
  loadCatalog: (service: RoundtableService) => Promise<void>
  loadTable: (service: RoundtableService, tableId: string) => Promise<void>
  createTable: (service: RoundtableService, prompt: string) => Promise<Table>
}

export const useRoundtableStore = create<RoundtableStore>((set) => ({
  tables: [],
  bots: [],
  currentTable: null,
  loading: false,
  error: null,

  async loadCatalog(service) {
    set({ loading: true, error: null })
    try {
      const [tables, bots] = await Promise.all([
        service.listTables(),
        service.listBots(),
      ])
      set({ tables, bots, loading: false })
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Could not load tables',
      })
    }
  },

  async loadTable(service, tableId) {
    set({ loading: true, error: null })
    try {
      const currentTable = await service.getTable(tableId)
      set({ currentTable, loading: false })
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Could not load this table',
      })
    }
  },

  async createTable(service, prompt) {
    const table = await service.createTable({ prompt })
    const tables = await service.listTables()
    set({ tables, currentTable: table })
    return table
  },
}))
