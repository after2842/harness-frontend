import { Link } from 'react-router'
import { BotAvatar } from '@/features/bots'

export function Brand() {
  return (
    <Link
      to="/tables"
      className="flex items-center gap-2 font-display text-[20px] font-bold"
    >
      <BotAvatar
        look={{ shape: 'circle', outlined: false }}
        personality="Warm"
        size={24}
      />
      roundtable
    </Link>
  )
}
