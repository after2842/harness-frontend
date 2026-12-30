import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppProviders } from '@/app/providers'
import { createMemoryStorage, createMockRoundtableService } from '@/services'
import { NewTablePage } from './NewTablePage'

describe('NewTablePage', () => {
  it('has a way back to the tables list', async () => {
    const service = createMockRoundtableService({ storage: createMemoryStorage() })
    render(
      <AppProviders service={service}>
        <MemoryRouter>
          <NewTablePage />
        </MemoryRouter>
      </AppProviders>,
    )
    expect(await screen.findByRole('link', { name: 'Back to tables' })).toHaveAttribute(
      'href',
      '/tables',
    )
  })
})
