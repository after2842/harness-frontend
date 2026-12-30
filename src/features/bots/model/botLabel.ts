import type { Bot } from '@/services/types'

/** Preset bots keep a role. User-created bots show the job on one line. */
export function botRoleLabel(bot: Pick<Bot, 'role' | 'job'>): string {
  const role = bot.role.trim()
  return role.length > 0 ? role : bot.job
}
