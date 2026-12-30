import type { BotLook, BotShape } from '@/services/types'

export const BOT_LOOKS: BotLook[] = [
  { shape: 'pill', outlined: true },
  { shape: 'circle', outlined: false },
  { shape: 'triangle', outlined: false },
  { shape: 'square', outlined: false },
  { shape: 'arch', outlined: false },
  { shape: 'pill', outlined: false },
  { shape: 'diamond', outlined: false },
  { shape: 'hex', outlined: false },
  { shape: 'dome', outlined: false },
  { shape: 'circle', outlined: true },
  { shape: 'triangle', outlined: true },
  { shape: 'square', outlined: true },
  { shape: 'arch', outlined: true },
  { shape: 'diamond', outlined: true },
  { shape: 'hex', outlined: true },
  { shape: 'dome', outlined: true },
]

export function lookKey(look: BotLook): string {
  return look.outlined ? `${look.shape}-o` : look.shape
}

export function nextAvailableLook(used: BotLook[], current?: BotLook): BotLook {
  const usedKeys = new Set(used.map(lookKey))
  const start = current
    ? BOT_LOOKS.findIndex((look) => lookKey(look) === lookKey(current))
    : -1

  for (let offset = 1; offset <= BOT_LOOKS.length; offset += 1) {
    const candidate = BOT_LOOKS[(start + offset) % BOT_LOOKS.length]
    if (candidate && !usedKeys.has(lookKey(candidate))) {
      return candidate
    }
  }

  return BOT_LOOKS[0] ?? { shape: 'circle' satisfies BotShape, outlined: false }
}
