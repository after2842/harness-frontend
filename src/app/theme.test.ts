import { beforeEach, describe, expect, it } from 'vitest'
import {
  applyThemePreference,
  readThemePreference,
  saveThemePreference,
  THEME_STORAGE_KEY,
} from './theme'

describe('theme preference', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('defaults to system and leaves data-theme unset', () => {
    expect(readThemePreference()).toBe('system')
    applyThemePreference('system')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('persists light and dark choices', () => {
    saveThemePreference('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(readThemePreference()).toBe('dark')

    saveThemePreference('light')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')

    saveThemePreference('system')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(readThemePreference()).toBe('system')
  })
})
