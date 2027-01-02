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
    await user.click(screen.getByRole('button', { name: 'Add a bot' }))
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
      await user.click(screen.getByRole('button', { name: 'Add a bot' }))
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
    expect(
      screen.queryByText('Most favor a one-page waitlist.'),
    ).not.toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Choose/ })[0]!)
    expect(await screen.findByText(/Starting in/)).toBeVisible()
    expect(
      (await service.getTable('table_launch'))?.conversation.decision?.status,
    ).toBe('pending')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(
      (await service.getTable('table_launch'))?.conversation.decision?.status,
    ).toBe('open')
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
    expect(await screen.findByText('What would the waitlist include?')).toBeVisible()
    expect(
      (await service.getTable('table_launch'))?.conversation.decision?.status,
    ).toBe('open')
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

  it('shows fact-question chips and hides On the table', async () => {
    const user = userEvent.setup()
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const table = await service.createTable({ prompt: 'What is photosynthesis?' })
    render(
      <AppProviders service={service}>
        <MemoryRouter initialEntries={[`/tables/${table.id}`]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    )
    expect(
      await screen.findByRole('heading', { name: 'What is photosynthesis?' }),
    ).toBeVisible()
    const main = screen.getByRole('main')
    expect(within(main).getAllByText(/sample answers/).length).toBeGreaterThan(0)
    expect(within(main).queryByText('On the table')).not.toBeInTheDocument()
    expect(
      within(main).getByRole('button', { name: 'Grow my newsletter' }),
    ).toBeVisible()
    await user.click(within(main).getByRole('button', { name: 'Grow my newsletter' }))
    expect(
      await screen.findByRole('heading', { name: 'Newsletter growth' }),
    ).toBeVisible()
    expect(
      within(screen.getByRole('main')).queryByRole('button', {
        name: 'Grow my newsletter',
      }),
    ).not.toBeInTheDocument()
  })

  it('hides a plan dissent line after that bot is removed', async () => {
    const service = createMockRoundtableService({
      storage: createMemoryStorage(createSeedSnapshot()),
    })
    const table = await service.createTable({ prompt: 'Help me grow my newsletter' })
    const option = table.conversation.decision?.options.find(
      (item) => item.title === 'Newsletter swaps',
    )
    await service.chooseDecision(table.id, option!.id)
    await service.pauseDecisionUndo(table.id)
    const pending = await service.getTable(table.id)
    const settled = {
      ...pending!,
      conversation: {
        ...pending!.conversation,
        phase: 'idle' as const,
        decision: {
          ...pending!.conversation.decision!,
          status: 'resolved' as const,
          undoExpiresAt: undefined,
          plan: {
            choiceLabel: 'Newsletter swaps',
            steps: [
              { when: 'Week 1', text: 'List ten newsletters your size' },
              { when: 'Week 2', text: 'Pitch a swap to three of them' },
              { when: 'Weeks 3-4', text: 'Run the swaps and count new readers' },
            ],
            leftOut: 'paid referral rewards',
            dissentBotId: 'wren',
            dissentText: 'Swaps stop bringing readers as soon as you stop pitching.',
          },
        },
      },
    }
    const storage = createMemoryStorage({
      bots: await service.listBots(),
      tables: [
        settled,
        ...(
          await Promise.all(
            (await service.listTables())
              .filter((item) => item.id !== table.id)
              .map((item) => service.getTable(item.id)),
          )
        ).filter((item) => item !== null),
      ],
    })
    const viewService = createMockRoundtableService({ storage })
    const user = userEvent.setup()
    render(
      <AppProviders service={viewService}>
        <MemoryRouter initialEntries={[`/tables/${table.id}`]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    )
    expect(
      await screen.findByRole('heading', { name: 'Newsletter growth' }),
    ).toBeVisible()
    expect(screen.getByRole('heading', { name: /plan for that/ })).toBeVisible()
    expect(screen.getByText('You chose: Newsletter swaps')).toBeVisible()
    expect(screen.getByText(/Wren disagrees/)).toBeVisible()
    expect(screen.getByText('On the table')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Wren' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove from table' }))
    expect(screen.queryByText(/Wren disagrees/)).not.toBeInTheDocument()
    expect(screen.getByText(/Left out:/)).toBeVisible()
  })

  it('offers one action when a table is missing', async () => {
    renderTable('/tables/missing-table')
    expect(
      await screen.findByRole('heading', { name: 'This table isn’t here' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Product launch' })).toBeVisible()
  })

  it('sends the composer on Enter and keeps a draft per table', async () => {
    const user = userEvent.setup()
    renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    const composer = screen.getByLabelText('Ask the table a question')
    await user.type(composer, 'Can Friday stay?')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Can Friday stay?')).toBeVisible()

    await user.type(
      screen.getByLabelText('Ask the table a question'),
      'Draft for launch',
    )
    await user.click(screen.getByRole('link', { name: /Newsletter/, hidden: true }))
    expect(await screen.findByRole('heading', { name: 'Newsletter' })).toBeVisible()
    await user.click(screen.getByRole('link', { name: /Product launch/, hidden: true }))
    expect(await screen.findByRole('heading', { name: 'Product launch' })).toBeVisible()
    expect(screen.getByLabelText('Ask the table a question')).toHaveValue(
      'Draft for launch',
    )
  })

  it('closes bot panels on Escape and returns focus to the opener', async () => {
    const user = userEvent.setup()
    renderTable('/tables/table_newsletter')
    await screen.findByRole('heading', { name: 'Newsletter' })

    const add = screen.getByRole('button', { name: 'Add a bot' })
    await user.click(add)
    expect(screen.getByRole('heading', { name: 'Add a bot' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('heading', { name: 'Add a bot' })).not.toBeInTheDocument()
    expect(add).toHaveFocus()

    await user.click(add)
    await user.click(screen.getByRole('button', { name: 'Create a new bot' }))
    expect(screen.getByRole('heading', { name: 'New bot' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('heading', { name: 'New bot' })).not.toBeInTheDocument()
    expect(add).toHaveFocus()

    const wren = screen.getByRole('button', { name: 'Wren' })
    await user.click(wren)
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    expect(screen.getByRole('heading', { name: 'Edit Wren' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('heading', { name: 'Edit Wren' })).not.toBeInTheDocument()
    expect(wren).toHaveFocus()

    await user.click(wren)
    await user.click(screen.getByRole('menuitem', { name: 'Replace' }))
    expect(screen.getByRole('heading', { name: 'Replace Wren' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('heading', { name: 'Replace Wren' }),
    ).not.toBeInTheDocument()
    expect(wren).toHaveFocus()
  })

  it('asks before closing a dirty bot form with Escape', async () => {
    const user = userEvent.setup()
    renderTable('/tables/table_newsletter')
    await screen.findByRole('heading', { name: 'Newsletter' })
    await user.click(screen.getByRole('button', { name: 'Wren' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const name = screen.getByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'Wren Lane')
    await user.keyboard('{Escape}')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Save changes to Wren?')).toBeVisible()
    expect(
      screen.getByRole('heading', { name: 'Edit Wren', hidden: true }),
    ).toBeVisible()
  })

  it('shows the empty-table line after every bot is removed', async () => {
    const user = userEvent.setup()
    const { service } = renderTable('/tables/table_newsletter')
    await screen.findByRole('heading', { name: 'Newsletter' })
    for (const name of ['Wren', 'Theo']) {
      await user.click(screen.getByRole('button', { name }))
      await user.click(screen.getByRole('menuitem', { name: 'Remove from table' }))
    }
    expect(await screen.findByText('No bots left at this table.')).toBeVisible()
    expect(screen.getAllByRole('button', { name: 'Add a bot' }).length).toBeGreaterThan(
      0,
    )
    expect((await service.getTable('table_newsletter'))?.botIds).toEqual([])
  })

  it('names each decision Choose button', async () => {
    renderTable('/tables/table_launch')
    await screen.findByRole('heading', { name: 'Product launch' })
    const waitlist = screen.getByRole('button', { name: 'Choose One-page waitlist' })
    expect(waitlist).toBeVisible()
    expect(waitlist.querySelector('button')).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Choose Full product site' }),
    ).toBeVisible()
  })
})
