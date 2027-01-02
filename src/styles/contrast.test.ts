import { describe, expect, it } from 'vitest'
import tokens from './tokens.css?raw'

function tokenValue(name: string, block: string): string {
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!match?.[1]) {
    throw new Error(`Missing ${name}`)
  }
  return match[1]
}

function channel(value: number): number {
  const scaled = value / 255
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  const value = hex.replace('#', '')
  const red = Number.parseInt(value.slice(0, 2), 16)
  const green = Number.parseInt(value.slice(2, 4), 16)
  const blue = Number.parseInt(value.slice(4, 6), 16)
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background))
  const darker = Math.min(luminance(foreground), luminance(background))
  return (lighter + 0.05) / (darker + 0.05)
}

describe('token contrast', () => {
  const light = tokens.split(":root[data-theme='dark']")[0] ?? tokens

  it('keeps muted placeholders and ask-only names at 4.5:1 or better', () => {
    const lightMuted = tokenValue('--muted', light)
    const lightBg = tokenValue('--bg', light)
    const lightSurface = tokenValue('--surface', light)
    const darkMuted = tokenValue('--dark-muted', light)
    const darkBg = tokenValue('--dark-bg', light)

    expect(contrastRatio(lightMuted, lightSurface)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(lightMuted, lightBg)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(darkMuted, darkBg)).toBeGreaterThanOrEqual(4.5)
  })
})
