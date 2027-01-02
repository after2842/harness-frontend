const drafts = new Map<string, string>()

export function readComposerDraft(tableId: string): string {
  return drafts.get(tableId) ?? ''
}

export function writeComposerDraft(tableId: string, value: string) {
  if (value) {
    drafts.set(tableId, value)
  } else {
    drafts.delete(tableId)
  }
}
