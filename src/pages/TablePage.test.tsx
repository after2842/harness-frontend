import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppProviders } from '@/app/providers'
import { AppRoutes } from '@/app/router'
import { createMemoryStorage, createMockRoundtableService } from '@/services'
import { createSeedSnapshot } from '@/services/mock/seed'

function renderTable(path: string) {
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

describe('table bot management', () => {
  it('adds an available bot to the table', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_newsletter')
    await screen.findByRole('heading', { name: 'Newsletter' })
    await user.click(screen.getByRole('button', { name: '+ Add a bot' }))
    await user.click(await screen.findByRole('button', { name: /Sam/ }))
    expect(await service.getTable('table_newsletter')).toMatchObject({
      botIds: expect.arrayContaining(['sam']),
    })
    expect(await screen.findByRole('button', { name: 'Sam' })).toBeVisible()
  })

  it('replaces a seated bot and keeps the outgoing bot in the collection', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Replace' }))
    await user.click(await screen.findByRole('button', { name: /Wren/ }))
    const table = await service.getTable('table_launch')
    expect(table?.botIds).toContain('wren')
    expect(table?.botIds).not.toContain('maya')
    expect((await service.listBots()).some((bot) => bot.id === 'maya')).toBe(true)
  })

  it('creates a replacement bot instead of adding a seventh seat', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Replace' }))
    await user.click(screen.getByRole('button', { name: 'Create a new bot' }))
    await user.type(screen.getByLabelText('What’s their job?'), 'Keeps notes.')
    await user.type(screen.getByLabelText('Name'), 'Rio')
    expect(screen.queryByLabelText('Role')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add Rio to the table' }))
    const table = await service.getTable('table_launch')
    expect(table?.botIds).toHaveLength(3)
    expect(table?.botIds).not.toContain('maya')
    const rio = (await service.listBots()).find((bot) => bot.name === 'Rio')
    expect(rio?.role).toBe('')
    expect(rio?.job).toBe('Keeps notes.')
  })

  it('removes a bot and restores that seat with undo', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove from table' }))
    expect(await screen.findByText('Removed Maya')).toBeVisible()
    expect((await service.getTable('table_launch'))?.botIds).not.toContain('maya')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect((await service.getTable('table_launch'))?.botIds).toContain('maya')
  })

  it('does not carry a removal undo onto another table', async () => {
    const user = userEvent.setup()
    renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove from table' }))
    expect(await screen.findByText('Removed Maya')).toBeVisible()
    await user.click(screen.getByRole('link', { name: /Newsletter/, hidden: true }))
    expect(await screen.findByRole('heading', { name: 'Newsletter' })).toBeVisible()
    expect(screen.queryByText('Removed Maya')).not.toBeInTheDocument()
  })

  it('blocks adding a seventh bot and explains the limit', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    for (const name of ['Otis', 'Wren', 'Leo']) {
      await user.click(screen.getByRole('button', { name: '+ Add a bot' }))
      await user.click(await screen.findByRole('button', { name: new RegExp(name) }))
    }
    expect((await service.getTable('table_launch'))?.botIds).toHaveLength(6)
    const add = screen.getByRole('button', { name: 'Add a bot' })
    expect(add).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('This table already has 6 bots.')).toBeVisible()
  })

  it('lets the user choose a decision and undo it', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    expect(screen.getByText('See all 8 messages')).toBeVisible()
    expect(screen.queryByText('Most favor a one-page waitlist.')).not.toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Choose/ })[0]!)
    expect(await screen.findByText(/Starting in/)).toBeVisible()
    expect((await service.getTable('table_launch'))?.conversation.decision?.status).toBe(
      'pending',
    )
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect((await service.getTable('table_launch'))?.conversation.decision?.status).toBe(
      'open',
    )
  })

  it('keeps an open decision when the composer sends a question', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.type(
      screen.getByLabelText('Ask the table a question'),
      'What would the waitlist include?',
    )
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(
      await screen.findByText('What would the waitlist include?'),
    ).toBeVisible()
    expect((await service.getTable('table_launch'))?.conversation.decision?.status).toBe(
      'open',
    )
  })

  it('asks before discarding unsaved bot edits and saves from the dialog', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const job = screen.getByLabelText('What’s their job?')
    await user.clear(job)
    await user.type(job, 'Turns goals into a weekly plan.')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect((await service.getBot('maya'))?.job).toBe('Turns goals into a weekly plan.')
  })

  it('asks before switching from a dirty edit form to another bot', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    await user.click(screen.getByRole('button', { name: 'Maya' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const job = screen.getByLabelText('What’s their job?')
    await user.clear(job)
    await user.type(job, 'Turns goals into a weekly plan.')
    await user.click(screen.getByRole('button', { name: 'Theo' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Save changes to Maya?')).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Discard' }))
    expect(screen.getByRole('heading', { name: 'Edit Theo' })).toBeVisible()
    expect(screen.getByLabelText('What’s their job?')).toHaveValue(
      'Finds the first customers and writes launch copy that sounds human.',
    )
    expect((await service.getBot('theo'))?.job).toBe(
      'Finds the first customers and writes launch copy that sounds human.',
    )
    expect((await service.getBot('maya'))?.job).toBe(
      'Turns big goals into a week-by-week plan.',
    )
  })

  it('offers one action when a table is missing', async () => {
    renderTable('/tables/missing-table')
    expect(await screen.findByRole('heading', { name: 'This table isn’t here' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Product launch' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'New table' })).not.toBeInTheDocument()
  })
})
