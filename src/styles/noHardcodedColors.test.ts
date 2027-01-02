import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'

const sources = import.meta.glob('../**/*.{css,svg,ts,tsx}', {
  eager: true,
  import: 'default',
  query: '?raw',
}) as Record<string, string>

const HEX = /#[0-9a-fA-F]{3,8}\b/

describe('hard-coded colors', () => {
  it('keeps hex colors in the token file', () => {
    const offenders = Object.entries(sources).flatMap(([path, contents]) => {
      if (path.endsWith('tokens.css') || path.endsWith('.test.ts') || path.endsWith('.test.tsx')) {
        return []
      }
      return contents.split('\n').flatMap((line, index) =>
        HEX.test(line) ? [`${path}:${index + 1}: ${line.trim()}`] : [],
      )
    })
    if (HEX.test(indexHtml)) {
      offenders.push('index.html contains a hex color')
    }
    expect(offenders).toEqual([])
  })

  it('sets the saved theme before the app module loads', () => {
    const themeScript = indexHtml.indexOf('roundtable.theme')
    const appModule = indexHtml.indexOf('/src/main.tsx')
    expect(themeScript).toBeGreaterThan(-1)
    expect(themeScript).toBeLessThan(appModule)
  })
})
