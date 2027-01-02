import type { StreamEvent } from './contracts/streamEvents'
import type {
  AskOnlyBotInput,
  Bot,
  BotDraft,
  BotId,
  CreateTableInput,
  SendMessageInput,
  Table,
  TableId,
  TableListItem,
} from './types'

/**
 * Async boundary for Roundtable data. The mock implements this today;
 * a real API can replace it without changing screens.
 */
export type RoundtableService = {
  listTables(query?: string): Promise<TableListItem[]>
  getTable(tableId: TableId): Promise<Table | null>
  listBots(query?: string): Promise<Bot[]>
  getBot(botId: BotId): Promise<Bot | null>

  createTable(input: CreateTableInput): Promise<Table>
  renameTable(tableId: TableId, title: string): Promise<Table>
  deleteTable(tableId: TableId): Promise<void>

  addBot(tableId: TableId, botId: BotId): Promise<Table>
  replaceBot(tableId: TableId, fromBotId: BotId, toBotId: BotId): Promise<Table>
  removeBot(tableId: TableId, botId: BotId): Promise<Table>
  createBot(
    draft: BotDraft,
    tableId?: TableId,
    replaceBotId?: BotId,
  ): Promise<Bot>
  editBot(botId: BotId, draft: BotDraft): Promise<Bot>

  askOnlyBot(input: AskOnlyBotInput): Promise<Table>
  sendMessage(input: SendMessageInput): Promise<Table>
  stopConversation(tableId: TableId): Promise<Table>
  resumeConversation(tableId: TableId): Promise<Table>

  chooseDecision(tableId: TableId, optionId: string): Promise<Table>
  customAnswerDecision(tableId: TableId, text: string): Promise<Table>
  undoDecision(tableId: TableId): Promise<Table>
  pauseDecisionUndo(tableId: TableId): Promise<Table>
  resumeDecisionUndo(tableId: TableId): Promise<Table>

  subscribeToTable(tableId: TableId, listener: (table: Table) => void): () => void
  subscribeToStream(tableId: TableId, listener: (event: StreamEvent) => void): () => void
}
