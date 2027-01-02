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

test('closes the appearance menu on Escape and outside click and returns focus', async ({
  page,
}) => {
  await seedTables(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/tables')
  const appearance = page.getByRole('button', { name: 'Appearance' })
  await appearance.click()
  await expect(page.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toHaveCount(0)
  await expect(appearance).toBeFocused()

  await appearance.click()
  await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toBeVisible()
  const menuBox = await page.getByRole('menu', { name: 'Appearance' }).boundingBox()
  expect(menuBox).toBeTruthy()
  await page.mouse.click(24, menuBox!.y + menuBox!.height + 32)
  await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toHaveCount(0)
  await expect(appearance).toBeFocused()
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
      await page.getByRole('button', { name: 'Appearance' }).click()
      await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toBeVisible()
      await page.screenshot({
        path: testInfo.outputPath(`theme_${theme}_tables_${viewport.name}.png`),
      })
      await page.keyboard.press('Escape')

      await page.goto('/tables/table_launch')
      await expect(page.getByRole('main').getByText('Your call')).toBeVisible()
      const title = page.getByRole('heading', { name: 'Product launch' })
      const add = page.getByRole('button', { name: 'Add a bot' })
      if (viewport.width === 375) {
        const titleBox = await title.boundingBox()
        const addBox = await add.boundingBox()
        expect(titleBox).toBeTruthy()
        expect(addBox).toBeTruthy()
        expect(addBox!.x - (titleBox!.x + titleBox!.width)).toBeGreaterThanOrEqual(8)
      }
      await page.screenshot({
        path: testInfo.outputPath(`theme_${theme}_conversation_${viewport.name}.png`),
      })
    })
  }
}
