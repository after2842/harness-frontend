import { expect, test, type Page } from '@playwright/test'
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
  await expect(page.getByText('See all 8 messages')).toBeVisible()
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Tables' }).getByText('Which launch page should we plan for?'),
  ).toBeVisible()

  await page.getByRole('button', { name: /Choose/ }).first().click()
  await expect(page.getByText(/Starting in/)).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()

  await page.getByRole('button', { name: 'Something else' }).click()
  await page.getByRole('textbox', { name: 'Something else' }).fill('Waitlist now, full site by April')
  await page.getByRole('button', { name: 'Choose custom answer' }).click()
  await expect(
    page.getByRole('main').getByText('Waitlist now, full site by April'),
  ).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Tables' }).getByText(/You chose/),
  ).toBeVisible()
})

async function expectMobileHeaderFits(page: Page, width: number) {
  await page.setViewportSize({ width, height: 812 })
  await page.goto('/tables/table_launch')
  const title = page.getByRole('heading', { name: 'Product launch' })
  await expect(title).toBeVisible()
  const titleFits = await title.evaluate((node) => node.scrollWidth <= node.clientWidth)
  expect(titleFits).toBe(true)

  for (const control of [
    page.getByRole('link', { name: 'Back to tables' }),
    page.getByRole('button', { name: 'Add a bot' }),
    page.getByRole('button', { name: 'Table menu' }),
  ]) {
    const box = await control.boundingBox()
    expect(box).toBeTruthy()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
}

test('keeps the Product launch title and header controls intact at 320px and 375px', async ({
  page,
}) => {
  await expectMobileHeaderFits(page, 320)
  await expectMobileHeaderFits(page, 375)
})

test('opens an open decision at 375px with Your call in view', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/tables/table_launch')
  await expect(page.getByRole('heading', { name: 'Product launch' })).toBeVisible()
  const yourCall = page.getByRole('main').getByText('Your call')
  await expect(yourCall).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Which launch page should we plan for?' }),
  ).toBeVisible()
  const yourCallBox = await yourCall.boundingBox()
  const seatBox = await page.getByRole('button', { name: 'Maya' }).boundingBox()
  expect(yourCallBox).toBeTruthy()
  expect(seatBox).toBeTruthy()
  expect(yourCallBox!.y).toBeGreaterThan(seatBox!.y + seatBox!.height - 4)

  const option = page.getByRole('button', { name: 'Choose One-page waitlist' })
  await expect(option).toBeVisible()
  await expect(option.locator('button')).toHaveCount(0)
  const optionBox = await option.boundingBox()
  const chooseBox = await option.getByText('Choose', { exact: true }).boundingBox()
  expect(optionBox).toBeTruthy()
  expect(chooseBox).toBeTruthy()
  expect(chooseBox!.x).toBeGreaterThan(optionBox!.x + optionBox!.width / 2)
  expect(chooseBox!.width).toBeLessThan(optionBox!.width / 2)
})

test('keeps Your call under the seat row after undo', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/tables/table_launch')
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
  await page.getByRole('button', { name: 'Choose One-page waitlist' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  const yourCall = page.getByRole('main').getByText('Your call')
  await expect(yourCall).toBeVisible()
  const yourCallBox = await yourCall.boundingBox()
  const seatBox = await page.getByRole('button', { name: 'Maya' }).boundingBox()
  expect(yourCallBox).toBeTruthy()
  expect(seatBox).toBeTruthy()
  expect(yourCallBox!.y).toBeGreaterThan(seatBox!.y + seatBox!.height - 4)
})

test('scrolls to Your call when a followed discussion opens a decision', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/tables/new')
  await page.getByLabel('What do you need help with?').fill(
    'We launch in 6 weeks with $2,000. Where do I start?',
  )
  await page.getByRole('button', { name: 'Start' }).click()
  const yourCall = page.getByRole('main').getByText('Your call')
  await expect(yourCall).toBeVisible({ timeout: 30_000 })
  const yourCallBox = await yourCall.boundingBox()
  const seatBox = await page.getByRole('button', { name: 'Maya' }).boundingBox()
  expect(yourCallBox).toBeTruthy()
  expect(seatBox).toBeTruthy()
  expect(yourCallBox!.y).toBeGreaterThan(seatBox!.y + seatBox!.height - 4)
  expect(yourCallBox!.y).toBeLessThan(700)
})

test('scrolls a sent message into view at 320px while Your call is showing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 812 })
  await page.goto('/tables/table_launch')
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
  await page.getByLabel('Ask the table a question').fill('Can the waitlist stay Friday?')
  await page.getByRole('button', { name: 'Send' }).click()

  const sent = page.getByRole('main').getByText('Can the waitlist stay Friday?')
  const reply = page
    .getByRole('main')
    .getByRole('paragraph')
    .filter({ hasText: 'Noted. I’ll keep that in mind as we go.' })
  await expect(sent).toBeVisible()
  await expect(reply).toBeVisible()

  const viewport = page.viewportSize()
  expect(viewport).toBeTruthy()
  for (const item of [sent, reply]) {
    const box = await item.boundingBox()
    expect(box).toBeTruthy()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height)
  }
})

test('returns to Your call at 320px after send, choose, and undo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 812 })
  await page.goto('/tables/table_launch')
  await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
  await page.getByLabel('Ask the table a question').fill('Can the waitlist stay Friday?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('main').getByText('Can the waitlist stay Friday?')).toBeVisible()
  await page.getByRole('button', { name: 'Choose One-page waitlist' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()

  const yourCall = page.getByRole('main').getByText('Your call')
  await expect(yourCall).toBeVisible()
  const yourCallBox = await yourCall.boundingBox()
  const seatBox = await page.getByRole('button', { name: 'Maya' }).boundingBox()
  expect(yourCallBox).toBeTruthy()
  expect(seatBox).toBeTruthy()
  expect(yourCallBox!.y).toBeGreaterThan(seatBox!.y + seatBox!.height - 4)
  expect(yourCallBox!.y).toBeLessThan(700)
})

test('treats a composer message as chat while a decision is open', async ({
  page,
}) => {
  await page.goto('/tables/table_launch')
  await page.getByLabel('Ask the table a question').fill('Can the waitlist stay Friday?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText('Can the waitlist stay Friday?')).toBeVisible()
  await expect(
    page.getByRole('paragraph').filter({ hasText: 'Noted. I’ll keep that in mind as we go.' }),
  ).toBeVisible()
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
  await expect(page.getByRole('main').getByText('Bots are joining')).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Tables' }).getByText('Bots are joining'),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible({
    timeout: 8_000,
  })
  await expect(
    page
      .getByRole('main')
      .getByRole('paragraph')
      .filter({ hasText: 'Pick the launch date first. I’ll turn it into a week-by-week plan.' }),
  ).toBeVisible({ timeout: 8_000 })
  await expect(page.getByRole('main').getByText(/bots discussing/)).toBeVisible({
    timeout: 8_000,
  })
  await expect(
    page.getByRole('navigation', { name: 'Tables' }).getByText(/bots discussing/),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('main').getByText('Discussion stopped')).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Tables' }).getByText('Discussion stopped'),
  ).toBeVisible()
  await expect(page.getByText('You stopped the bots')).toHaveCount(0)
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByRole('main').getByText('Discussion stopped')).toHaveCount(0)
})
