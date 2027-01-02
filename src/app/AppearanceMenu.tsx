import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useSyncExternalStore } from 'react'
import { CheckIcon, IconButton, MoreIcon } from '@/components/ui'
import {
  readThemePreference,
  saveThemePreference,
  subscribeThemePreference,
  type ThemePreference,
} from './theme'

const OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

export function AppearanceMenu() {
  const preference = useSyncExternalStore(
    subscribeThemePreference,
    readThemePreference,
    () => 'system' as const,
  )

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <IconButton label="Appearance">
          <MoreIcon />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-40 min-w-52 rounded-md border border-line-strong bg-surface p-1.5"
        >
          <DropdownMenu.Label className="px-3 py-2 text-meta text-muted">
            Appearance
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={preference}
            onValueChange={(value) => saveThemePreference(value as ThemePreference)}
            role="radiogroup"
            aria-label="Appearance"
          >
            {OPTIONS.map((option) => (
              <DropdownMenu.RadioItem
                key={option.id}
                value={option.id}
                className="flex min-h-tap cursor-pointer items-center justify-between rounded-md px-3 text-small outline-none data-[highlighted]:bg-fill active:bg-fill-hover"
              >
                {option.label}
                <DropdownMenu.ItemIndicator>
                  <CheckIcon size={16} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
