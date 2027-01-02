import { useSyncExternalStore } from 'react'
import {
  readThemePreference,
  saveThemePreference,
  subscribeThemePreference,
  type ThemePreference,
} from './theme'

const OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

export function ThemeSwitch() {
  const preference = useSyncExternalStore(
    subscribeThemePreference,
    readThemePreference,
    () => 'system' as const,
  )

  return (
    <div className="flex gap-1" role="group" aria-label="Theme">
      {OPTIONS.map((option) => {
        const selected = preference === option.id
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            className={
              selected
                ? 'min-h-tap flex-1 rounded-full bg-fill px-2 text-meta font-medium text-ink'
                : 'min-h-tap flex-1 rounded-full px-2 text-meta text-muted hover:bg-fill'
            }
            onClick={() => saveThemePreference(option.id)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
