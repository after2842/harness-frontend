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

test('applies a saved dark theme before the app mounts', async ({ page }) => {
  await useTheme(page, 'dark')
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(
    page.getByRole('heading', { name: 'What do you need help with?' }),
  ).toBeVisible()
})

test('defaults to the system theme', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme')
})

for (const theme of ['light', 'dark'] as const) {
  for (const viewport of VIEWPORTS) {
    test(`captures ${theme} screens at ${viewport.name}px`, async ({ page }, testInfo) => {
      await useTheme(page, theme)
      await page.setViewportSize({ width: viewport.width, height: viewport.height })

      await page.goto('/')
      await expect(
        page.getByRole('heading', { name: 'What do you need help with?' }),
      ).toBeVisible()
      await page.screenshot({
        path: testInfo.outputPath(`theme_${theme}_first_run_${viewport.name}.png`),
      })

      await seedTables(page)
      await page.goto('/tables')
      await expect(page.getByRole('navigation', { name: 'Tables' })).toBeVisible()
      await page.screenshot({
        path: testInfo.outputPath(`theme_${theme}_tables_${viewport.name}.png`),
      })

      await page.goto('/tables/table_launch')
      await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
      await page.screenshot({
        path: testInfo.outputPath(`theme_${theme}_conversation_${viewport.name}.png`),
      })
    })
  }
}
