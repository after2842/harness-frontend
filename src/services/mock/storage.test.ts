import { describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '@/lib/constants'
import { createLocalStorage } from './storage'

describe('snapshot storage', () => {
  it('falls back to a fresh start when saved data is corrupt', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(createLocalStorage().read()).toBeNull()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bots: 'nope' }))
    expect(createLocalStorage().read()).toBeNull()
  })
})
