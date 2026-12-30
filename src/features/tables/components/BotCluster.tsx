import { BotAvatar } from '@/features/bots'
import type { Bot } from '@/services/types'

const CLUSTER_SIZE = 46
const AVATAR_SINGLE = 26
const AVATAR_GROUP = 18

type BotClusterProps = {
  bots: Bot[]
}

export function BotCluster({ bots }: BotClusterProps) {
  const shown = bots.slice(0, 3)
  return (
    <span
      className="relative flex shrink-0 items-center justify-center rounded-full bg-fill"
      style={{ width: CLUSTER_SIZE, height: CLUSTER_SIZE }}
    >
      {shown.map((bot, index) => (
        <span
          key={bot.id}
          className="absolute"
          style={clusterPosition(shown.length, index)}
        >
          <BotAvatar
            look={bot.look}
            personality={bot.personality}
            size={shown.length > 1 ? AVATAR_GROUP : AVATAR_SINGLE}
          />
        </span>
      ))}
    </span>
  )
}

function clusterPosition(count: number, index: number): { left: number; top: number } {
  if (count <= 1) {
    return { left: 10, top: 10 }
  }
  if (count === 2) {
    return index === 0 ? { left: 6, top: 14 } : { left: 22, top: 14 }
  }
  if (index === 0) {
    return { left: 14, top: 6 }
  }
  if (index === 1) {
    return { left: 6, top: 22 }
  }
  return { left: 22, top: 22 }
}
