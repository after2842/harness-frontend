export const NEUTRAL_REPLIES = [
  'Noted. I’ll keep that in mind as we go.',
  'Thanks. I’ll keep that with the rest of the notes.',
  'Got it. I’ll hold onto that while we continue.',
  'Understood. I’ll keep that in view.',
] as const

export function neutralReply(index: number): string {
  return NEUTRAL_REPLIES[index % NEUTRAL_REPLIES.length] ?? NEUTRAL_REPLIES[0]
}
