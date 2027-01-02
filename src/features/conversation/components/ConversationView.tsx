import { useId, useMemo, useState } from 'react'
import { Button, PlayIcon } from '@/components/ui'
import { UndoToast } from '@/features/decisions'
import { canStopConversation } from '../model/conversation'
import { readComposerDraft, writeComposerDraft } from '../model/composerDrafts'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
import type { Bot, Table } from '@/services/types'

type ConversationViewProps = {
  table: Table
  bots: Bot[]
  onSend: (text: string) => void
  onStop: () => void
  onResume: () => void
  onChoose: (optionId: string) => void
  onCustom: (text: string) => void
  onUndo: () => void
  onPauseUndo: () => void
  onResumeUndo: () => void
  onClearAskOnly: () => void
}

export function ConversationView({
  table,
  bots,
  onSend,
  onStop,
  onResume,
  onChoose,
  onCustom,
  onUndo,
  onPauseUndo,
  onResumeUndo,
  onClearAskOnly,
}: ConversationViewProps) {
  const conversation = table.conversation
  const botById = useMemo(() => new Map(bots.map((bot) => [bot.id, bot])), [bots])
  const [draft, setDraft] = useState(() => readComposerDraft(table.id))
  const [customOpen, setCustomOpen] = useState(false)
  const [customText, setCustomText] = useState('')
  const mountId = useId()

  const asked = conversation.askOnlyBotId
    ? botById.get(conversation.askOnlyBotId)
    : undefined
  const showStop = canStopConversation(conversation) && draft.trim().length === 0
  const pending = conversation.decision?.status === 'pending'
  const composerPlaceholder = asked
    ? `Ask ${asked.name}`
    : conversation.decision?.status === 'open'
      ? 'Ask the table a question'
      : 'Message the table'

  return (
    <div
      className="flex min-h-0 w-full min-w-0 flex-1 flex-col"
      data-conversation=""
      data-mount-id={mountId}
    >
      <MessageList
        table={table}
        bots={bots}
        customOpen={customOpen}
        customText={customText}
        onCustomOpen={setCustomOpen}
        onCustomText={setCustomText}
        onSend={onSend}
        onChoose={onChoose}
        onCustom={onCustom}
      />

      {pending ? (
        <UndoToast
          expiresAt={conversation.decision?.undoExpiresAt ?? 0}
          onUndo={onUndo}
          onPause={onPauseUndo}
          onResume={onResumeUndo}
        />
      ) : null}

      {conversation.phase === 'stopped' && conversation.seatedBotIds.length > 0 ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2">
          <p className="text-small text-muted">Jump in, or let the bots finish.</p>
          <Button onClick={onResume}>
            <PlayIcon size={16} />
            Resume
          </Button>
        </div>
      ) : null}

      {asked ? (
        <p className="mb-2 text-center text-small text-muted">
          Only {asked.name} will answer. The others can still read along.
        </p>
      ) : null}

      <Composer
        tableId={table.id}
        draft={draft}
        asked={asked}
        placeholder={composerPlaceholder}
        showStop={showStop}
        onDraftChange={(value) => {
          setDraft(value)
          writeComposerDraft(table.id, value)
        }}
        onSend={onSend}
        onStop={onStop}
        onClearAskOnly={onClearAskOnly}
      />
    </div>
  )
}
