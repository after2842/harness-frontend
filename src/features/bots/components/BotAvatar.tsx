import {
  AVATAR_VIEWBOX,
  eyeStyleForPersonality,
  isSmallAvatar,
  lookShift,
  outlineStrokeForSize,
  shapeGeometry,
} from '../model/avatarGeometry'
import type { BotLook, Personality } from '@/services/types'

const DEFAULT_AVATAR_SIZE = 40
const EYE_STROKE = 3
const SMALL_EYE_RADIUS = 4
const WINK_DOT_RADIUS = 3.6
const HAPPY_EYE_RADIUS = 3.4
const CALM_EYE_RADIUS = 3.2

type BotAvatarProps = {
  look: BotLook
  personality: Personality
  size?: number
  title?: string
  lookToward?: 'left' | 'right' | null
}

function Eyes({
  personality,
  eyeY,
  eyeGap,
  color,
  small,
  shiftX,
}: {
  personality: Personality
  eyeY: number
  eyeGap: number
  color: string
  small: boolean
  shiftX: number
}) {
  const leftX = 24 - eyeGap + shiftX
  const rightX = 24 + eyeGap + shiftX

  if (small) {
    return (
      <>
        <circle cx={leftX} cy={eyeY} r={SMALL_EYE_RADIUS} fill={color} />
        <circle cx={rightX} cy={eyeY} r={SMALL_EYE_RADIUS} fill={color} />
      </>
    )
  }

  const style = eyeStyleForPersonality(personality)

  if (style === 'happy') {
    return (
      <>
        <path
          d={`M${leftX - HAPPY_EYE_RADIUS} ${eyeY + 1.6}q3.4-5.6 6.8 0`}
          stroke={color}
          strokeWidth={EYE_STROKE}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${rightX - HAPPY_EYE_RADIUS} ${eyeY + 1.6}q3.4-5.6 6.8 0`}
          stroke={color}
          strokeWidth={EYE_STROKE}
          fill="none"
          strokeLinecap="round"
        />
      </>
    )
  }

  if (style === 'calm') {
    return (
      <>
        <path
          d={`M${leftX - CALM_EYE_RADIUS} ${eyeY - 1}q3.2 4 6.4 0`}
          stroke={color}
          strokeWidth={EYE_STROKE}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${rightX - CALM_EYE_RADIUS} ${eyeY - 1}q3.2 4 6.4 0`}
          stroke={color}
          strokeWidth={EYE_STROKE}
          fill="none"
          strokeLinecap="round"
        />
      </>
    )
  }

  if (style === 'wink') {
    return (
      <>
        <circle cx={leftX} cy={eyeY} r={WINK_DOT_RADIUS} fill={color} />
        <path
          d={`M${rightX - CALM_EYE_RADIUS} ${eyeY + 1.2}q3.2-4.6 6.4 0`}
          stroke={color}
          strokeWidth={EYE_STROKE}
          fill="none"
          strokeLinecap="round"
        />
      </>
    )
  }

  return (
    <>
      <rect x={leftX - 2.5} y={eyeY - 4.5} width={5} height={9} rx={2.5} fill={color} />
      <rect
        x={rightX - 2.5}
        y={eyeY - 4.5}
        width={5}
        height={9}
        rx={2.5}
        fill={color}
      />
    </>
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
        <g
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth={outlineStrokeForSize(size)}
          strokeLinejoin="round"
          transform={`translate(24 24) scale(${0.92}) translate(-24 -24)`}
          dangerouslySetInnerHTML={{ __html: spec.svg }}
        />
      ) : (
        <g fill="var(--ink)" dangerouslySetInnerHTML={{ __html: spec.svg }} />
      )}
      <Eyes
        personality={personality}
        eyeY={spec.eyeY}
        eyeGap={spec.eyeOffsetX}
        color={eyeColor}
        small={small}
        shiftX={shiftX}
      />
    </svg>
  )
}
