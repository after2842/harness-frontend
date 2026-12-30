import {
  AVATAR_EYE_STROKE,
  AVATAR_OUTLINE_SCALE,
  AVATAR_VIEWBOX,
  eyesForPersonality,
  isSmallAvatar,
  lookShift,
  outlineStrokeForSize,
  shapeGeometry,
  type EyePath,
} from '../model/avatarGeometry'
import type { BotLook, Personality } from '@/services/types'

const DEFAULT_AVATAR_SIZE = 40

type BotAvatarProps = {
  look: BotLook
  personality: Personality
  size?: number
  title?: string
  lookToward?: 'left' | 'right' | null
}

function Eye({
  eye,
  x,
  y,
  scale,
  color,
}: {
  eye: EyePath
  x: number
  y: number
  scale: number
  color: string
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {eye.kind === 'fill' ? (
        <path d={eye.path} fill={color} />
      ) : (
        <path
          d={eye.path}
          fill="none"
          stroke={color}
          strokeWidth={AVATAR_EYE_STROKE}
          strokeLinecap="round"
        />
      )}
    </g>
  )
}

export function BotAvatar({
  look,
  personality,
  size = DEFAULT_AVATAR_SIZE,
  title,
  lookToward = null,
}: BotAvatarProps) {
  const spec = shapeGeometry(look.shape)
  const eyeColor = look.outlined ? 'var(--ink)' : 'var(--surface)'
  const small = isSmallAvatar(size)
  const shiftX = lookShift(look, lookToward)
  const eyes = eyesForPersonality(personality, small)
  const eyeScale = small ? 1 : spec.eyeScale

  return (
    <svg
      width={size}
      height={size}
      viewBox={AVATAR_VIEWBOX}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
      className="block shrink-0 overflow-visible"
    >
      {look.outlined ? (
        <path
          d={spec.path}
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth={outlineStrokeForSize(size)}
          strokeLinejoin="round"
          transform={`translate(24 24) scale(${AVATAR_OUTLINE_SCALE}) translate(-24 -24)`}
        />
      ) : (
        <path d={spec.path} fill="var(--ink)" />
      )}
      <Eye
        eye={eyes.left}
        x={24 - spec.eyeGap + shiftX}
        y={spec.eyeY}
        scale={eyeScale}
        color={eyeColor}
      />
      <Eye
        eye={eyes.right}
        x={24 + spec.eyeGap + shiftX}
        y={spec.eyeY}
        scale={eyeScale}
        color={eyeColor}
      />
    </svg>
  )
}
