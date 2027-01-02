export const THEME_STORAGE_KEY = 'roundtable.theme'

export type ThemePreference = 'light' | 'dark' | 'system'

const THEME_EVENT = 'roundtable-theme'

export function readThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') {
      return stored
    }
  } catch {
    return 'system'
  }
  return 'system'
}

export function applyThemePreference(preference: ThemePreference) {
  const root = document.documentElement
  if (preference === 'system') {
    root.removeAttribute('data-theme')
    return
  }
  root.setAttribute('data-theme', preference)
}

export function saveThemePreference(preference: ThemePreference) {
  try {
    if (preference === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY)
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, preference)
    }
  } catch {
    // The in-memory choice still applies for this visit.
  }
  applyThemePreference(preference)
  window.dispatchEvent(new Event(THEME_EVENT))
}

export function subscribeThemePreference(onStoreChange: () => void) {
  window.addEventListener(THEME_EVENT, onStoreChange)
  window.addEventListener('storage', onStoreChange)
  return () => {
    window.removeEventListener(THEME_EVENT, onStoreChange)
    window.removeEventListener('storage', onStoreChange)
  }
}
