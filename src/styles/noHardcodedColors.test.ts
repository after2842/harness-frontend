import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'

const sources = import.meta.glob('../**/*.{css,svg,ts,tsx}', {
  eager: true,
  import: 'default',
  query: '?raw',
}) as Record<string, string>

const HEX = /#[0-9a-fA-F]{3,8}\b/
const FUNCTION_COLOR = /\b(?:rgba?|hsla?)\(/
const NAMED_COLOR =
  /(?:^|[\s:'"`])(?:white|black|red|green|blue|gray|grey|orange|yellow|purple|pink|brown|cyan|magenta|silver|gold|navy|teal|maroon|olive|lime|aqua|fuchsia)(?:$|[\s;'"`,)])/
const TAILWIND_PALETTE =
  /\b(?:text|bg|border|ring|fill|stroke|from|to|via|outline|decoration|accent|caret|divide)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?\b/
const TAILWIND_SCALE = /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-/

function offendersIn(path: string, contents: string): string[] {
  return contents.split('\n').flatMap((line, index) => {
    if (
      HEX.test(line) ||
      FUNCTION_COLOR.test(line) ||
      NAMED_COLOR.test(line) ||
      TAILWIND_PALETTE.test(line) ||
      TAILWIND_SCALE.test(line)
    ) {
      return [`${path}:${index + 1}: ${line.trim()}`]
    }
    return []
  })
}

describe('hard-coded colors', () => {
  it('keeps raw colors and palette classes in the token file', () => {
    const offenders = Object.entries(sources).flatMap(([path, contents]) => {
      if (path.endsWith('tokens.css') || path.endsWith('.test.ts') || path.endsWith('.test.tsx')) {
        return []
      }
      return offendersIn(path, contents)
    })
    offenders.push(...offendersIn('index.html', indexHtml))
    expect(offenders).toEqual([])
  })

  it('sets the saved theme before the app module loads', () => {
    const themeScript = indexHtml.indexOf('roundtable.theme')
    const appModule = indexHtml.indexOf('/src/main.tsx')
    expect(themeScript).toBeGreaterThan(-1)
    expect(themeScript).toBeLessThan(appModule)
  })
})
