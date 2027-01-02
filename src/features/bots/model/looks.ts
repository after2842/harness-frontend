import type { BotLook, BotShape } from '@/services/types'

export const BOT_SHAPES: BotShape[] = [
  'circle',
  'triangle',
  'square',
  'arch',
  'pill',
  'diamond',
  'hex',
  'dome',
  'capsule',
  'flower',
]

export const BOT_LOOKS: BotLook[] = [
  { shape: 'pill', outlined: true },
  ...BOT_SHAPES.flatMap((shape): BotLook[] => [
    { shape, outlined: false },
    { shape, outlined: true },
  ]).filter((look) => !(look.shape === 'pill' && look.outlined)),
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
