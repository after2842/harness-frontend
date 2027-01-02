import { createContext } from 'react'
import { createStore } from 'zustand/vanilla'
import type { Bot, BotDraft, RoundtableService, Table, TableListItem } from '@/services'
import { toTableListItem } from '@/features/tables/model/tables'
import {
  applyStreamEvent,
  createStreamTableState,
  type StreamTableState,
} from '@/features/conversation/model/streamReducer'
import {
  createFrameScheduler,
  type FrameScheduler,
} from '@/features/conversation/model/frameScheduler'

export type TableLoadState =
  | { status: 'loading' }
  | { status: 'ready'; table: Table }
  | { status: 'missing' }
  | { status: 'error'; error: string }

export type RoundtableStore = {
  service: RoundtableService
  tables: TableListItem[]
  bots: Bot[]
  catalogLoading: boolean
  catalogError: string | null
  actionError: string | null
  tableLoads: Record<string, TableLoadState>
  currentTableId: string | null
  streamTables: Record<string, StreamTableState>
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
  createBot: (
    draft: BotDraft,
    tableId?: string,
    replaceBotId?: string,
  ) => Promise<Bot>
  editBot: (botId: string, draft: BotDraft) => Promise<void>
  askOnlyBot: (tableId: string, botId: string | null) => Promise<void>
  sendMessage: (tableId: string, text: string) => Promise<void>
  stopConversation: (tableId: string) => Promise<void>
  resumeConversation: (tableId: string) => Promise<void>
  chooseDecision: (tableId: string, optionId: string) => Promise<void>
  customAnswerDecision: (tableId: string, text: string) => Promise<void>
  undoDecision: (tableId: string) => Promise<void>
  pauseDecisionUndo: (tableId: string) => Promise<void>
  resumeDecisionUndo: (tableId: string) => Promise<void>
  subscribeToTable: (tableId: string, listener: (table: Table) => void) => () => void
}

export type RoundtableStoreApi = ReturnType<typeof createRoundtableStore>

export const StoreContext = createContext<RoundtableStoreApi | null>(null)

const loadingState = (): TableLoadState => ({ status: 'loading' })

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export type RoundtableStoreOptions = {
  createScheduler?: () => FrameScheduler
}

export function createRoundtableStore(
  service: RoundtableService,
  options: RoundtableStoreOptions = {},
) {
  const createScheduler = options.createScheduler ?? createFrameScheduler
  return createStore<RoundtableStore>((set, get) => {
    const streamSchedulers = new Map<string, FrameScheduler>()
    const rememberTable = (table: Table) => {
      const item = toTableListItem(table)
      const tables = get().tables.some((entry) => entry.id === table.id)
        ? get().tables.map((entry) => (entry.id === table.id ? item : entry))
        : [item, ...get().tables]
      set({
        actionError: null,
        tables,
        tableLoads: {
          ...get().tableLoads,
          [table.id]: { status: 'ready', table },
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
      catalogLoading: true,
      catalogError: null,
      actionError: null,
      tableLoads: {},
      currentTableId: null,
      streamTables: {},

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
            [tableId]: loadingState(),
          },
        })
        try {
          const table = await service.getTable(tableId)
          if (get().currentTableId !== tableId) {
            return
          }
          if (table) {
            rememberTable(table)
          }
          set({
            tableLoads: {
              ...get().tableLoads,
              [tableId]: table
                ? { status: 'ready', table }
                : { status: 'missing' },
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
                status: 'error',
                error: errorMessage(error, 'Could not load this table'),
              },
            },
          })
        }
      },

      async refreshTable(tableId) {
        const table = await service.getTable(tableId)
        if (table) {
          rememberTable(table)
          return
        }
        set({
          tableLoads: {
            ...get().tableLoads,
            [tableId]: { status: 'missing' },
          },
        })
      },

      async createTable(prompt) {
        try {
          const table = await service.createTable({ prompt })
          const tables = await service.listTables()
          set({
            tables,
            currentTableId: table.id,
            actionError: null,
            tableLoads: {
              ...get().tableLoads,
              [table.id]: { status: 'ready', table },
            },
          })
          return table
        } catch (error) {
          set({ actionError: errorMessage(error, 'Could not create that table.') })
          throw error
        }
      },

      async renameTable(tableId, title) {
        try {
          const table = await service.renameTable(tableId, title)
          await get().loadCatalog()
          rememberTable(table)
          return table
        } catch (error) {
          set({ actionError: errorMessage(error, 'Could not rename this table.') })
          throw error
        }
      },

      async deleteTable(tableId) {
        try {
          await service.deleteTable(tableId)
          const nextLoads = { ...get().tableLoads }
          delete nextLoads[tableId]
          await get().loadCatalog()
          set({
            actionError: null,
            tableLoads: nextLoads,
            currentTableId:
              get().currentTableId === tableId ? null : get().currentTableId,
          })
        } catch (error) {
          set({ actionError: errorMessage(error, 'Could not delete this table.') })
          throw error
        }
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

      async createBot(draft, tableId, replaceBotId) {
        try {
          const bot = await service.createBot(draft, tableId, replaceBotId)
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

      async sendMessage(tableId, text) {
        await applyTableAction(
          (nextService) => nextService.sendMessage({ tableId, text }),
          'Could not send that message.',
        )
      },

      async stopConversation(tableId) {
        streamSchedulers.get(tableId)?.flush()
        await applyTableAction(
          (nextService) => nextService.stopConversation(tableId),
          'Could not stop the bots.',
        )
      },

      async resumeConversation(tableId) {
        await applyTableAction(
          (nextService) => nextService.resumeConversation(tableId),
          'Could not resume the discussion.',
        )
      },

      async chooseDecision(tableId, optionId) {
        await applyTableAction(
          (nextService) => nextService.chooseDecision(tableId, optionId),
          'Could not save that choice.',
        )
      },

      async customAnswerDecision(tableId, text) {
        await applyTableAction(
          (nextService) => nextService.customAnswerDecision(tableId, text),
          'Could not save that answer.',
        )
      },

      async undoDecision(tableId) {
        await applyTableAction(
          (nextService) => nextService.undoDecision(tableId),
          'Could not undo that choice.',
        )
      },

      async pauseDecisionUndo(tableId) {
        const table = await service.pauseDecisionUndo(tableId)
        rememberTable(table)
      },

      async resumeDecisionUndo(tableId) {
        const table = await service.resumeDecisionUndo(tableId)
        rememberTable(table)
      },

      subscribeToTable(tableId, listener) {
        const stopTable = service.subscribeToTable(tableId, (table) => {
          rememberTable(table)
          listener(table)
        })
        const scheduler = createScheduler()
        streamSchedulers.set(tableId, scheduler)
        let streamState = get().streamTables[tableId] ?? createStreamTableState(tableId)
        const stopStream = service.subscribeToStream(tableId, (event) => {
          streamState = applyStreamEvent(streamState, event)
          scheduler.schedule(() => {
            set({
              streamTables: {
                ...get().streamTables,
                [tableId]: streamState,
              },
            })
          })
        })
        return () => {
          scheduler.flush()
          streamSchedulers.delete(tableId)
          stopStream()
          stopTable()
        }
      },
    }
  })
}
