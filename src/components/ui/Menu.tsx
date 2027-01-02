import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'

export type MenuItem = {
  id: string
  label: string
  onSelect: () => void
  tone?: 'default' | 'danger'
}

type MenuProps = {
  trigger: ReactNode
  items: MenuItem[]
  label?: string
}

export function Menu({ trigger, items, label }: MenuProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-40 min-w-52 rounded-md border border-line-strong bg-surface p-1.5"
        >
          {label ? (
            <DropdownMenu.Label className="px-3 py-2 text-meta text-muted">
              {label}
            </DropdownMenu.Label>
          ) : null}
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.id}
              className="flex min-h-tap cursor-pointer items-center rounded-md px-3 text-small outline-none data-[highlighted]:bg-fill active:bg-fill-hover focus-visible:-outline-offset-2"
              onSelect={item.onSelect}
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
