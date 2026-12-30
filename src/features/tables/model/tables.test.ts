import { describe, expect, it } from 'vitest'
import { createSeedSnapshot } from '@/services/mock/seed'
import {
  filterBots,
  filterTables,
  normalizeTableTitle,
  sortTablesForList,
  toTableListItem,
} from './tables'

describe('table and bot search', () => {
  const snapshot = createSeedSnapshot()
  const tables = snapshot.tables.map(toTableListItem)

  it('matches tables by title, preview, or waiting question', () => {
    expect(filterTables(tables, 'newsletter').map((table) => table.title)).toEqual([
      'Newsletter',
    ])
    expect(filterTables(tables, 'waitlist').map((table) => table.title)).toEqual([])
    expect(filterTables(tables, 'launch page').map((table) => table.title)).toEqual([
      'Product launch',
    ])
  })

  it('matches bots by name, role, or job', () => {
    expect(filterBots(snapshot.bots, 'iris').map((bot) => bot.name)).toEqual(['Iris'])
    expect(filterBots(snapshot.bots, 'finance').map((bot) => bot.name)).toEqual([
      'Otis',
    ])
  })

  it('puts waiting decisions first and sorts the rest by activity', () => {
    const sorted = sortTablesForList(tables)
    expect(sorted.waiting.map((table) => table.title)).toEqual(['Product launch'])
    expect(sorted.rest.length).toBe(3)
  })

  it('trims rename titles and rejects empty or long names', () => {
    expect(normalizeTableTitle('  Spring launch  ')).toBe('Spring launch')
    expect(normalizeTableTitle('   ')).toBeNull()
    expect(normalizeTableTitle('x'.repeat(41))).toBeNull()
  })
})
