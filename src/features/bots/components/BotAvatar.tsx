import type { BotLook, Personality } from '@/services/types'

const VIEWBOX_SIZE = 48
const DEFAULT_AVATAR_SIZE = 40
const SMALL_AVATAR_SIZE = 28
const OUTLINE_STROKE_SMALL = 4.5
const OUTLINE_STROKE_LARGE = 3.5
const EYE_STROKE = 3

type ShapeSpec = {
  path: string
  eyeY: number
  eyeGap: number
}

const SHAPES: Record<BotLook['shape'], ShapeSpec> = {
  circle: { path: 'M24 3a21 21 0 1 1 0 42a21 21 0 1 1 0-42z', eyeY: 23, eyeGap: 6 },
  triangle: {
    path: 'M20.5 7.5c1.6-2.7 5.4-2.7 7 0l16 27.5c1.6 2.7-.4 6-3.5 6H8c-3.1 0-5.1-3.3-3.5-6z',
    eyeY: 29,
    eyeGap: 5,
  },
  square: {
    path: 'M15 4h18a11 11 0 0 1 11 11v18a11 11 0 0 1-11 11H15A11 11 0 0 1 4 33V15A11 11 0 0 1 15 4z',
    eyeY: 22,
    eyeGap: 6,
  },
  arch: {
    path: 'M5 23C5 12.5 13.5 4 24 4s19 8.5 19 19v17c0 2.2-1.8 4-4 4H9c-2.2 0-4-1.8-4-4z',
    eyeY: 25,
    eyeGap: 6,
  },
  pill: {
    path: 'M24 2a14 14 0 0 1 14 14v16a14 14 0 0 1-28 0V16A14 14 0 0 1 24 2z',
    eyeY: 18,
    eyeGap: 5,
  },
  diamond: {
    path: 'M20.5 4.5c1.9-1.9 5.1-1.9 7 0l16 16c1.9 1.9 1.9 5.1 0 7l-16 16c-1.9 1.9-5.1 1.9-7 0l-16-16c-1.9-1.9-1.9-5.1 0-7z',
    eyeY: 23,
    eyeGap: 5.5,
  },
  hex: {
    path: 'M20 4.3a8 8 0 0 1 8 0l11 6.4a8 8 0 0 1 4 6.9v12.8a8 8 0 0 1-4 6.9l-11 6.4a8 8 0 0 1-8 0L9 37.3a8 8 0 0 1-4-6.9V17.6a8 8 0 0 1 4-6.9z',
    eyeY: 24,
    eyeGap: 6,
  },
}

type BotAvatarProps = {
  look: BotLook
  personality: Personality
  size?: number
  title?: string
}

function Eyes({
  personality,
  eyeY,
  eyeGap,
  color,
  expressive,
}: {
  personality: Personality
  eyeY: number
  eyeGap: number
  color: string
  expressive: boolean
}) {
  return (
    <>
      {[-1, 1].map((side) => {
        const x = 24 + side * eyeGap
        if (!expressive) {
          return <circle key={side} cx={x} cy={eyeY} r={3.2} fill={color} />
        }
        if (personality === 'Warm') {
          return (
            <path
              key={side}
              d={`M${x - 3.4} ${eyeY + 1.6}q3.4-5.6 6.8 0`}
              stroke={color}
              strokeWidth={EYE_STROKE}
              fill="none"
              strokeLinecap="round"
            />
          )
        }
        if (personality === 'Calm') {
          return (
            <path
              key={side}
              d={`M${x - 3.2} ${eyeY - 1}q3.2 4 6.4 0`}
              stroke={color}
              strokeWidth={EYE_STROKE}
              fill="none"
              strokeLinecap="round"
            />
          )
        }
        if (personality === 'Playful') {
          return side < 0 ? (
            <circle key={side} cx={x} cy={eyeY} r={3.2} fill={color} />
          ) : (
            <path
              key={side}
              d={`M${x - 3.2} ${eyeY}h6.4`}
              stroke={color}
              strokeWidth={EYE_STROKE}
              fill="none"
              strokeLinecap="round"
            />
          )
        }
        return (
          <rect
            key={side}
            x={x - 2.5}
            y={eyeY - 4.5}
            width={5}
            height={9}
            rx={2.5}
            fill={color}
          />
        )
      })}
    </>
  )
}

export function BotAvatar({
  look,
  personality,
  size = DEFAULT_AVATAR_SIZE,
  title,
}: BotAvatarProps) {
  const spec = SHAPES[look.shape]
  const eyeColor = look.outlined ? 'var(--ink)' : 'var(--surface)'
  const outlineStroke =
    size < SMALL_AVATAR_SIZE ? OUTLINE_STROKE_SMALL : OUTLINE_STROKE_LARGE

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
      className="block shrink-0 overflow-visible"
    >
      {look.outlined ? (
        <g
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth={outlineStroke}
          strokeLinejoin="round"
          transform="translate(24 24) scale(.92) translate(-24 -24)"
        >
          <path d={spec.path} />
        </g>
      ) : (
        <path d={spec.path} fill="var(--ink)" />
      )}
      <Eyes
        personality={personality}
        eyeY={spec.eyeY}
        eyeGap={spec.eyeGap}
        color={eyeColor}
        expressive={size >= SMALL_AVATAR_SIZE}
      />
    </svg>
  )
}
