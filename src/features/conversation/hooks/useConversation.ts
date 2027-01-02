import { useCallback, useEffect } from 'react'
import { useRoundtableStore } from '@/app/useRoundtableStore'

export function useConversation(tableId: string | undefined) {
  const loadTable = useRoundtableStore((state) => state.loadTable)
  const tables = useRoundtableStore((state) => state.tables)
  const bots = useRoundtableStore((state) => state.bots)
  const sendMessage = useRoundtableStore((state) => state.sendMessage)
  const stopConversation = useRoundtableStore((state) => state.stopConversation)
  const resumeConversation = useRoundtableStore((state) => state.resumeConversation)
  const chooseDecision = useRoundtableStore((state) => state.chooseDecision)
  const customAnswerDecision = useRoundtableStore(
    (state) => state.customAnswerDecision,
  )
  const undoDecision = useRoundtableStore((state) => state.undoDecision)
  const pauseDecisionUndo = useRoundtableStore((state) => state.pauseDecisionUndo)
  const resumeDecisionUndo = useRoundtableStore((state) => state.resumeDecisionUndo)
  const askOnlyBot = useRoundtableStore((state) => state.askOnlyBot)
  const subscribeToTable = useRoundtableStore((state) => state.subscribeToTable)
  const actionError = useRoundtableStore((state) => state.actionError)
  const clearActionError = useRoundtableStore((state) => state.clearActionError)
  const load = useRoundtableStore((state) =>
    tableId ? state.tableLoads[tableId] : undefined,
  )

  useEffect(() => {
    clearActionError()
    if (tableId) {
      void loadTable(tableId)
    }
  }, [clearActionError, loadTable, tableId])

  useEffect(() => {
    if (!tableId) {
      return
    }
    return subscribeToTable(tableId, () => undefined)
  }, [subscribeToTable, tableId])

  useEffect(() => {
    if (!tableId) {
      return
    }
    return () => {
      void resumeDecisionUndo(tableId).catch(() => undefined)
    }
  }, [resumeDecisionUndo, tableId])

  const run = useCallback(async (action: () => Promise<void>) => {
    try {
      await action()
    } catch {
      // The store already records the action error.
    }
  }, [])

  return {
    load,
    tables,
    bots,
    actionError,
    clearActionError,
    loadTable,
    onSend: (text: string) => {
      if (!tableId) {
        return
      }
      void run(() => sendMessage(tableId, text))
    },
    onStop: () => {
      if (!tableId) {
        return
      }
      void run(() => stopConversation(tableId))
    },
    onResume: () => {
      if (!tableId) {
        return
      }
      void run(() => resumeConversation(tableId))
    },
    onChoose: (optionId: string) => {
      if (!tableId) {
        return
      }
      void run(() => chooseDecision(tableId, optionId))
    },
    onCustom: (text: string) => {
      if (!tableId) {
        return
      }
      void run(() => customAnswerDecision(tableId, text))
    },
    onUndo: () => {
      if (!tableId) {
        return
      }
      void run(() => undoDecision(tableId))
    },
    onPauseUndo: () => {
      if (!tableId) {
        return
      }
      void run(() => pauseDecisionUndo(tableId))
    },
    onResumeUndo: useCallback(() => {
      if (!tableId) {
        return
      }
      void run(() => resumeDecisionUndo(tableId))
    }, [resumeDecisionUndo, run, tableId]),
    onClearAskOnly: () => {
      if (!tableId) {
        return
      }
      void run(() => askOnlyBot(tableId, null))
    },
    onAskOnly: (botId: string) => {
      if (!tableId) {
        return
      }
      void run(() => askOnlyBot(tableId, botId))
    },
  }
}
