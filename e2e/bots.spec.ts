import { expect, test } from '@playwright/test'
import { STORAGE_KEY } from '../src/lib/constants'
import { createSeedSnapshot } from '../src/services/mock/seed'

test('adds, replaces, and removes a bot from a table', async ({ page }) => {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot))
    },
    { key: STORAGE_KEY, snapshot: createSeedSnapshot() },
  )
  await page.goto('/tables/table_newsletter')
  await expect(page.getByRole('heading', { name: 'Newsletter' })).toBeVisible()
  await page.getByRole('button', { name: '+ Add a bot' }).click()
  await page.getByRole('button', { name: /Sam/ }).click()
  await expect(page.getByRole('button', { name: 'Sam' })).toBeVisible()

  await page.getByRole('button', { name: 'Wren' }).click()
  await page.getByRole('menuitem', { name: 'Replace' }).click()
  await page.getByRole('button', { name: /Leo/ }).click()
  await expect(page.getByRole('button', { name: 'Leo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Wren' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Leo' }).click()
  await page.getByRole('menuitem', { name: 'Remove from table' }).click()
  await expect(page.getByText('Removed Leo')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Leo' })).toBeVisible()
})
