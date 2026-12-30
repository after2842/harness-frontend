import { expect, test } from '@playwright/test'
import { STORAGE_KEY } from '../src/lib/constants'
import { createSeedSnapshot } from '../src/services/mock/seed'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot))
    },
    { key: STORAGE_KEY, snapshot: createSeedSnapshot() },
  )
})

test('folds a finished discussion and resolves a decision with undo', async ({
  page,
}) => {
  await page.goto('/tables/table_launch')
  await expect(page.getByRole('heading', { name: 'Product launch' })).toBeVisible()
  await expect(page.getByText('3 bots discussed this')).toBeVisible()
  await expect(page.getByText('Most favor a one-page waitlist.')).toBeVisible()
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()

  await page.getByRole('button', { name: 'Choose' }).first().click()
  await expect(page.getByText(/Starting in/)).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()

  await page.getByRole('button', { name: 'Something else' }).click()
  await page.getByLabel('Something else').fill('Waitlist now, full site by April')
  await page.getByRole('button', { name: 'Choose' }).last().click()
  await expect(page.getByText('Waitlist now, full site by April')).toBeVisible()
})

test('treats a composer message as chat while a decision is open', async ({
  page,
}) => {
  await page.goto('/tables/table_launch')
  await page.getByLabel('Or type your own answer').fill('Can the waitlist stay Friday?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText('Can the waitlist stay Friday?')).toBeVisible()
  await expect(page.getByText('Noted. I’ll keep that in mind as we go.')).toBeVisible()
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
})

test('joins bots one by one on a new table and can stop the discussion', async ({
  page,
}) => {
  await page.goto('/tables/new')
  await page.getByLabel('What do you need help with?').fill(
    'We launch in 6 weeks with $2,000. Where do I start?',
  )
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('heading', { name: 'Product launch' })).toBeVisible()
  await expect(page.getByText('Bots are joining')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Stop all' })).toBeVisible({
    timeout: 8_000,
  })
  await expect(
    page.getByText('Pick the launch date first. I’ll turn it into a week-by-week plan.'),
  ).toBeVisible({ timeout: 8_000 })
  await expect(page.getByText(/bots discussing/)).toBeVisible({ timeout: 8_000 })
  await page.getByRole('button', { name: 'Stop all' }).click()
  await expect(page.getByRole('main').getByText('Discussion stopped')).toBeVisible()
  await expect(page.getByText('You stopped the bots')).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByText('You stopped the bots')).toHaveCount(0)
})
