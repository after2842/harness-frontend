import avatars from './avatars.json'
import type { BotLook, BotShape, Personality } from '@/services/types'

type ShapeGeometry = {
  svg: string
  eyeY: number
  eyeOffsetX: number
}

const SHAPE_KEY: Record<BotShape, keyof typeof avatars.shapes> = {
  circle: 'circle',
  triangle: 'tri',
  square: 'sq',
  arch: 'arch',
  pill: 'pill',
  diamond: 'diamond',
  hex: 'hex',
  dome: 'dome',
}

export const AVATAR_VIEWBOX = avatars.viewBox
export const AVATAR_SMALL_BELOW_PX = 28
export const AVATAR_OUTLINE_STROKE = 3.5
export const AVATAR_OUTLINE_STROKE_SMALL = 4.5
export const AVATAR_OUTLINE_SCALE = 0.92
export const AVATAR_LOOK_OFFSET = avatars.rules.lookOffset
export const AVATAR_SPEAKING_LIFT_PX = avatars.rules.speakingLiftPx
export const AVATAR_DIMMED_OPACITY = avatars.rules.dimmedOpacity

export function shapeGeometry(shape: BotShape): ShapeGeometry {
  return avatars.shapes[SHAPE_KEY[shape]]
}

const EYE_STYLE: Record<Personality, 'happy' | 'bar' | 'wink' | 'calm'> = {
  Warm: 'happy',
  Direct: 'bar',
  Playful: 'wink',
  Calm: 'calm',
}

export function eyeStyleForPersonality(
  personality: Personality,
): 'happy' | 'bar' | 'wink' | 'calm' {
  return EYE_STYLE[personality]
}

export function outlineStrokeForSize(size: number): number {
  return size < AVATAR_SMALL_BELOW_PX
    ? AVATAR_OUTLINE_STROKE_SMALL
    : AVATAR_OUTLINE_STROKE
}

export function isSmallAvatar(size: number): boolean {
  return size < AVATAR_SMALL_BELOW_PX
}

export function lookShift(look: BotLook, toward?: 'left' | 'right' | null): number {
  if (!toward) {
    return 0
  }
  const direction = toward === 'left' ? -1 : 1
  return direction * AVATAR_LOOK_OFFSET * (look.outlined ? 1 : 1)
}
