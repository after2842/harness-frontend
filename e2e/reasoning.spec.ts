import { expect, test, type Page } from '@playwright/test'
import { STORAGE_KEY } from '../src/lib/constants'
import { THEME_STORAGE_KEY } from '../src/app/theme'
import { createSeedSnapshot } from '../src/services/mock/seed'

const VIEWPORTS = [
  { name: '375', width: 375, height: 812 },
  { name: '1440', width: 1440, height: 900 },
] as const

async function seedTables(page: Page) {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot))
    },
    { key: STORAGE_KEY, snapshot: createSeedSnapshot() },
  )
}

async function useTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value)
    },
    { key: THEME_STORAGE_KEY, value: theme },
  )
}

async function startLaunchTable(page: Page) {
  await page.goto('/tables/new')
  await page.getByLabel('What do you need help with?').fill(
    'We launch in 6 weeks with $2,000. Where do I start?',
  )
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('heading', { name: 'Product launch' })).toBeVisible()
}

test('shows working, folded, and opened bot work at 375 and 1440', async ({
  page,
}) => {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await startLaunchTable(page)
    await expect(page.getByText('Reading stripe.com/pricing…')).toBeVisible({
      timeout: 12_000,
    })
    await expect(page.locator('[aria-busy="true"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()

    const worked = page.getByRole('button', { name: /Worked for \d+s · 3 steps/ })
    await expect(worked).toBeVisible({ timeout: 12_000 })
    await expect(worked).toHaveAttribute('aria-expanded', 'false')
    await expect(
      page
        .getByRole('main')
        .getByRole('paragraph')
        .filter({ hasText: 'Pick the launch date first. I’ll turn it into a week-by-week plan.' }),
    ).toBeVisible()

    await worked.click()
    await expect(worked).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('Searched "waitlist tools" · 5 results')).toBeVisible()
    await expect(page.getByText('Read stripe.com/pricing')).toBeVisible()
    const toggleBox = await worked.boundingBox()
    expect(toggleBox).toBeTruthy()
    if (viewport.width === 375) {
      expect(toggleBox!.height).toBeGreaterThanOrEqual(44)
    }
  }
})

test('shows a tool failure sentence after a reply', async ({ page }) => {
  await seedTables(page)
  await page.goto('/tables/table_launch')
  await page.getByLabel('Ask the table a question').fill('Can the waitlist stay Friday?')
  await page.getByRole('button', { name: 'Send' }).click()
  const failure = page.getByRole('button', {
    name: 'Couldn’t open stripe.com. Answered without it.',
  })
  await expect(failure).toBeVisible({ timeout: 12_000 })
  await expect(failure).toHaveAttribute('aria-expanded', 'false')
  await expect(
    page
      .getByRole('main')
      .getByRole('paragraph')
      .filter({ hasText: 'Noted. I’ll keep that in mind as we go.' }),
  ).toBeVisible()
})

test('keeps arrived text and shows Stopped after Stop', async ({ page }) => {
  await startLaunchTable(page)
  await expect(page.getByText(/Reading stripe.com\/pricing|Searching the web|Thinking/)).toBeVisible({
    timeout: 12_000,
  })
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('main').getByText('Stopped', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Stop' })).toHaveCount(0)
})

for (const theme of ['light', 'dark'] as const) {
  for (const viewport of VIEWPORTS) {
    test(`captures ${theme} reasoning screens at ${viewport.name}px`, async ({
      page,
    }, testInfo) => {
      await useTheme(page, theme)
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await startLaunchTable(page)
      await expect(page.getByText('Reading stripe.com/pricing…')).toBeVisible({
        timeout: 12_000,
      })
      await page.screenshot({
        path: testInfo.outputPath(`reasoning_${theme}_working_${viewport.name}.png`),
      })

      const worked = page.getByRole('button', { name: /Worked for \d+s · 3 steps/ })
      await expect(worked).toBeVisible({ timeout: 12_000 })
      await page.screenshot({
        path: testInfo.outputPath(`reasoning_${theme}_folded_${viewport.name}.png`),
      })
      await worked.click()
      await expect(page.getByText('Read stripe.com/pricing')).toBeVisible()
      await page.screenshot({
        path: testInfo.outputPath(`reasoning_${theme}_opened_${viewport.name}.png`),
      })
    })

    test(`captures ${theme} tool failure at ${viewport.name}px`, async ({
      page,
    }, testInfo) => {
      await useTheme(page, theme)
      await seedTables(page)
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto('/tables/table_launch')
      await page.getByLabel('Ask the table a question').fill('Can the waitlist stay Friday?')
      await page.getByRole('button', { name: 'Send' }).click()
      await expect(
        page.getByRole('button', {
          name: 'Couldn’t open stripe.com. Answered without it.',
        }),
      ).toBeVisible({ timeout: 12_000 })
      await page.screenshot({
        path: testInfo.outputPath(`reasoning_${theme}_failed_${viewport.name}.png`),
      })
    })

    test(`captures ${theme} stopped turn at ${viewport.name}px`, async ({
      page,
    }, testInfo) => {
      await useTheme(page, theme)
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await startLaunchTable(page)
      await expect(
        page.getByText(/Reading stripe.com\/pricing|Searching the web|Thinking/),
      ).toBeVisible({ timeout: 12_000 })
      await page.getByRole('button', { name: 'Stop' }).click()
      await expect(page.getByRole('main').getByText('Stopped', { exact: true })).toBeVisible()
      await page.screenshot({
        path: testInfo.outputPath(`reasoning_${theme}_stopped_${viewport.name}.png`),
      })
    })
  }
}
