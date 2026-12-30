import avatars from './avatars.json'
import type { BotLook, BotShape, Personality } from '@/services/types'

export type EyePath = {
  kind: 'fill' | 'stroke'
  path: string
}

export type ShapeGeometry = {
  path: string
  eyeY: number
  eyeGap: number
  eyeScale: number
}

const SHAPES = avatars.shapes as Record<BotShape, ShapeGeometry>

export const AVATAR_VIEWBOX = `0 0 ${avatars.viewBox} ${avatars.viewBox}`
export const AVATAR_SMALL_BELOW_PX = avatars.smallSize
export const AVATAR_OUTLINE_STROKE = avatars.outline.stroke
export const AVATAR_OUTLINE_STROKE_SMALL = avatars.outline.strokeSmall
export const AVATAR_OUTLINE_SCALE = avatars.outline.scale
export const AVATAR_LOOK_OFFSET = avatars.lookOffset
export const AVATAR_EYE_STROKE = avatars.eyeStroke
export const AVATAR_SPEAKING_LIFT_PX = 8
export const AVATAR_DIMMED_OPACITY = 0.35

export function shapeGeometry(shape: BotShape): ShapeGeometry {
  return SHAPES[shape]
}

export function outlineStrokeForSize(size: number): number {
  return size < AVATAR_SMALL_BELOW_PX
    ? AVATAR_OUTLINE_STROKE_SMALL
    : AVATAR_OUTLINE_STROKE
}

export function isSmallAvatar(size: number): boolean {
  return size < AVATAR_SMALL_BELOW_PX
}

export function lookShift(_look: BotLook, toward?: 'left' | 'right' | null): number {
  if (!toward) {
    return 0
  }
  return toward === 'left' ? -AVATAR_LOOK_OFFSET : AVATAR_LOOK_OFFSET
}

export function eyesForPersonality(
  personality: Personality,
  small: boolean,
): { left: EyePath; right: EyePath } {
  if (small) {
    const smallEye = avatars.eyes.small as EyePath
    return { left: smallEye, right: smallEye }
  }

  if (personality === 'Playful') {
    return {
      left: avatars.eyes.Playful.left as EyePath,
      right: avatars.eyes.Playful.right as EyePath,
    }
  }

  const eye = avatars.eyes[personality] as EyePath
  return { left: eye, right: eye }
}
