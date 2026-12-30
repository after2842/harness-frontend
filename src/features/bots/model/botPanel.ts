export type BotPanelState =
  | { kind: 'closed' }
  | { kind: 'add' }
  | { kind: 'replace'; botId: string }
  | { kind: 'create'; replaceBotId: string | null }
  | { kind: 'edit'; botId: string }

export const CLOSED_PANEL: BotPanelState = { kind: 'closed' }
