import { createContext } from 'react'
import { createStore } from 'zustand/vanilla'
import type { Bot, BotDraft, RoundtableService, Table, TableListItem } from '@/services'

export type TableLoadState = {
  table: Table | null
  loading: boolean
  error: string | null
  missing: boolean
}

export type RoundtableStore = {
  service: RoundtableService
  tables: TableListItem[]
  bots: Bot[]
  catalogLoading: boolean
  catalogError: string | null
  actionError: string | null
  tableLoads: Record<string, TableLoadState>
  currentTableId: string | null
  clearActionError: () => void
  loadCatalog: () => Promise<void>
  loadTable: (tableId: string) => Promise<void>
  refreshTable: (tableId: string) => Promise<void>
  createTable: (prompt: string) => Promise<Table>
  renameTable: (tableId: string, title: string) => Promise<Table>
  deleteTable: (tableId: string) => Promise<void>
  addBot: (tableId: string, botId: string) => Promise<void>
  replaceBot: (tableId: string, fromBotId: string, toBotId: string) => Promise<void>
  removeBot: (tableId: string, botId: string) => Promise<void>
  createBot: (draft: BotDraft, tableId?: string) => Promise<Bot>
  editBot: (botId: string, draft: BotDraft) => Promise<void>
  askOnlyBot: (tableId: string, botId: string | null) => Promise<void>
}

export type RoundtableStoreApi = ReturnType<typeof createRoundtableStore>

export const StoreContext = createContext<RoundtableStoreApi | null>(null)

const emptyLoad = (): TableLoadState => ({
  table: null,
  loading: false,
  error: null,
  missing: false,
})

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function createRoundtableStore(service: RoundtableService) {
  return createStore<RoundtableStore>((set, get) => {
    const rememberTable = (table: Table) => {
      set({
        actionError: null,
        tableLoads: {
          ...get().tableLoads,
          [table.id]: { table, loading: false, error: null, missing: false },
        },
      })
    }

    const applyTableAction = async (
      action: (nextService: RoundtableService) => Promise<Table>,
      fallback: string,
    ) => {
      try {
        const table = await action(service)
        await get().loadCatalog()
        rememberTable(table)
      } catch (error) {
        set({ actionError: errorMessage(error, fallback) })
        throw error
      }
    }

    return {
      service,
      tables: [],
      bots: [],
      catalogLoading: false,
      catalogError: null,
      actionError: null,
      tableLoads: {},
      currentTableId: null,

      clearActionError() {
        set({ actionError: null })
      },

      async loadCatalog() {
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
            catalogError: errorMessage(error, 'Could not load tables'),
          })
        }
      },

      async loadTable(tableId) {
        set({
          currentTableId: tableId,
          tableLoads: {
            ...get().tableLoads,
            [tableId]: { ...emptyLoad(), loading: true },
          },
        })
        try {
          const table = await service.getTable(tableId)
          if (get().currentTableId !== tableId) {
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
          if (get().currentTableId !== tableId) {
            return
          }
          set({
            tableLoads: {
              ...get().tableLoads,
              [tableId]: {
                table: null,
                loading: false,
                error: errorMessage(error, 'Could not load this table'),
                missing: false,
              },
            },
          })
        }
      },

      async refreshTable(tableId) {
        const table = await service.getTable(tableId)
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
      },

      async createTable(prompt) {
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
        const table = await service.renameTable(tableId, title)
        await get().loadCatalog()
        rememberTable(table)
        return table
      },

      async deleteTable(tableId) {
        await service.deleteTable(tableId)
        const nextLoads = { ...get().tableLoads }
        delete nextLoads[tableId]
        await get().loadCatalog()
        set({
          tableLoads: nextLoads,
          currentTableId:
            get().currentTableId === tableId ? null : get().currentTableId,
        })
      },

      async addBot(tableId, botId) {
        await applyTableAction(
          (nextService) => nextService.addBot(tableId, botId),
          'Could not add that bot.',
        )
      },

      async replaceBot(tableId, fromBotId, toBotId) {
        await applyTableAction(
          (nextService) => nextService.replaceBot(tableId, fromBotId, toBotId),
          'Could not replace that bot.',
        )
      },

      async removeBot(tableId, botId) {
        await applyTableAction(
          (nextService) => nextService.removeBot(tableId, botId),
          'Could not remove that bot.',
        )
      },

      async createBot(draft, tableId) {
        try {
          const bot = await service.createBot(draft, tableId)
          await get().loadCatalog()
          if (tableId) {
            await get().refreshTable(tableId)
          }
          set({ actionError: null })
          return bot
        } catch (error) {
          set({ actionError: errorMessage(error, 'Could not create that bot.') })
          throw error
        }
      },

      async editBot(botId, draft) {
        try {
          await service.editBot(botId, draft)
          await get().loadCatalog()
          const tableId = get().currentTableId
          if (tableId) {
            await get().refreshTable(tableId)
          }
          set({ actionError: null })
        } catch (error) {
          set({ actionError: errorMessage(error, 'Could not save that bot.') })
          throw error
        }
      },

      async askOnlyBot(tableId, botId) {
        await applyTableAction(
          (nextService) => nextService.askOnlyBot({ tableId, botId }),
          'Could not ask only that bot.',
        )
      },
    }
  })
}
