import { expect, test } from '@playwright/test'
import { STORAGE_KEY } from '../src/lib/constants'
import { createFreshSnapshot } from '../src/services/mock/seed'

test('opens the first-run screen and can reach tables', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'What do you need help with?' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Plan my launch' }).click()
  await expect(page.getByLabel('What do you need help with?')).toHaveValue(
    'We launch in 6 weeks with $2,000. Where do I start?',
  )
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(
    page.getByRole('heading', { name: /Product launch|We launch/ }),
  ).toBeVisible()
})

test('opens first run when saved data is corrupt', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, '{not json')
  }, STORAGE_KEY)
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'What do you need help with?' }),
  ).toBeVisible()
  await expect(page.getByText('Choose a table, or start a new one.')).toHaveCount(0)
  const stored = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)
  expect(stored === null || JSON.parse(stored).tables.length === 0).toBe(true)
})

test('opens first run when there are no tables', async ({ page }) => {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot))
    },
    { key: STORAGE_KEY, snapshot: createFreshSnapshot() },
  )
  await page.goto('/tables')
  await expect(
    page.getByRole('heading', { name: 'What do you need help with?' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tables' })).toHaveCount(0)
})
