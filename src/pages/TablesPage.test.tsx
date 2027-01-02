import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppProviders } from '@/app/providers'
import { AppRoutes } from '@/app/router'
import { createMemoryStorage, createMockRoundtableService } from '@/services'
import { createFreshSnapshot, createSeedSnapshot } from '@/services/mock/seed'

function renderTables(path = '/tables') {
  const service = createMockRoundtableService({
    storage: createMemoryStorage(createSeedSnapshot()),
  })
  return {
    service,
    ...render(
      <AppProviders service={service}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    ),
  }
}

describe('tables list management', () => {
  it('shows the empty search state and clears it', async () => {
    const user = userEvent.setup()
    renderTables()
    await screen.findByRole('link', { name: /Newsletter/ })
    await user.click(screen.getByRole('button', { name: 'Search tables' }))
    await user.type(
      screen.getByRole('searchbox', { name: 'Search tables' }),
      'no-such-table',
    )
    expect(await screen.findByText('No tables found')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(await screen.findByRole('link', { name: /Newsletter/ })).toBeVisible()
  })

  it('renames a table from the table menu', async () => {
    const user = userEvent.setup()
    const { service } = renderTables('/tables/table_newsletter')
    await screen.findByRole('heading', { name: 'Newsletter' })
    await user.click(screen.getByRole('button', { name: 'Table menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Rename table' }))
    const field = screen.getByLabelText('Table name')
    await user.clear(field)
    await user.type(field, 'Weekly letter')
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Weekly letter' })).toBeVisible()
    expect((await service.getTable('table_newsletter'))?.title).toBe('Weekly letter')
  })

  it('returns focus to the table menu after Escape or Cancel', async () => {
    const user = userEvent.setup()
    renderTables('/tables/table_newsletter')
    await screen.findByRole('heading', { name: 'Newsletter' })
    const menu = screen.getByRole('button', { name: 'Table menu' })

    menu.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('dialog')).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(menu).toHaveFocus()

    menu.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(menu).toHaveFocus()
  })

  it('deletes a table after confirming', async () => {
    const user = userEvent.setup()
    const { service } = renderTables('/tables/table_budget')
    await screen.findByRole('heading', { name: 'Home budget' })
    await user.click(screen.getByRole('button', { name: 'Table menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete table' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.click(within(dialog).getByRole('button', { name: 'Delete table' }))
    expect(await service.getTable('table_budget')).toBeNull()
    expect(screen.queryByRole('link', { name: /Home budget/ })).not.toBeInTheDocument()
  })

  it('sends an empty tables list to first run', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createFreshSnapshot()),
    })
    render(
      <AppProviders service={service}>
        <MemoryRouter initialEntries={['/tables']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    )
    expect(
      await screen.findByRole('heading', { name: 'What do you need help with?' }),
    ).toBeVisible()
    expect(
      screen.queryByText('Choose a table, or start a new one.'),
    ).not.toBeInTheDocument()
  })
})
